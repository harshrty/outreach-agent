import sys
import pandas as pd
from pathlib import Path
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

from core.config import load_context
from core.cv_parser import parse_cv
from core.github_fetcher import fetch_github_info
from core.email_generator import generate_emails


def main():
    print("=" * 40)
    print("   Outreach Email Agent")
    print("=" * 40)
    print()

    try:
        context = load_context()
    except FileNotFoundError as e:
        print(f"ERROR: {e}")
        sys.exit(1)

    contacts_file = context.get("contacts_file", "contacts.xlsx")
    if not Path(contacts_file).exists():
        print(f"ERROR: Contacts file not found at '{contacts_file}'")
        sys.exit(1)

    contacts_df = (
        pd.read_csv(contacts_file)
        if contacts_file.endswith(".csv")
        else pd.read_excel(contacts_file)
    )
    print(f"Contacts loaded: {len(contacts_df)}")

    print("Parsing CV ...", end=" ", flush=True)
    try:
        cv_text = parse_cv(context["cv_path"])
    except FileNotFoundError as e:
        print(f"\nERROR: {e}")
        sys.exit(1)
    print(f"done ({len(cv_text):,} chars)")

    github_summary = ""
    if context.get("github_url"):
        print("Fetching GitHub profile ...", end=" ", flush=True)
        github_summary = fetch_github_info(context["github_url"])
        print("done" if github_summary else "skipped (no data returned)")

    print()
    print(f"Generating {len(contacts_df)} emails via Groq ...\n")

    try:
        results_df = generate_emails(contacts_df, context, cv_text, github_summary)
    except ValueError as e:
        print(f"ERROR: {e}")
        sys.exit(1)

    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    out_path = f"outreach_output_{ts}.xlsx"
    results_df.to_excel(out_path, index=False)

    done = (results_df["Status"] == "Done").sum()
    errors = (results_df["Status"] == "Error").sum()

    print()
    print("=" * 40)
    print(f"Emails generated : {done}")
    if errors:
        print(f"Errors           : {errors}")
    print(f"Output file      : {out_path}")
    print("=" * 40)


if __name__ == "__main__":
    main()
