import os
from typing import Callable, Optional
import pandas as pd
from groq import Groq
from dotenv import load_dotenv

load_dotenv()


def build_system_prompt(context: dict, cv_text: str, github_summary: str) -> str:
    parts = [
        f"You are a world-class career coach writing cold outreach emails on behalf of {context['your_name']}.",
        "",
        "=== CANDIDATE PROFILE ===",
        f"Name: {context['your_name']}",
    ]
    if context.get("github_url"):
        parts.append(f"GitHub: {context['github_url']}")
    parts += [
        "",
        "=== RESUME / CV ===",
        cv_text,
    ]
    if github_summary:
        parts += ["", "=== GITHUB PROJECTS ===", github_summary]
    if context.get("additional_context"):
        parts += ["", "=== ADDITIONAL CONTEXT ===", context["additional_context"]]
    parts += [
        "",
        "=== EMAIL RULES (NON-NEGOTIABLE) ===",
        "1. Total email body: 120–160 words. Never more.",
        "2. First sentence: a specific, genuine hook about THEIR company or work — not a generic opener.",
        "3. Mention 1–2 things from the candidate's background that are directly relevant to this company.",
        "4. Close with a soft, respectful ask: referral guidance, intro to the right team, or awareness of open roles.",
        "5. Always mention 'resume attached'.",
        "6. Tone: warm, confident, not desperate. No clichés ('hope this finds you well', 'I wanted to reach out', 'I am writing to', 'synergies').",
        "7. Output format — EXACTLY this structure, nothing else:",
        "   Subject: <subject line>",
        "   <blank line>",
        "   <email body>",
    ]
    return "\n".join(parts)


def _split_subject_body(text: str):
    lines = text.splitlines()
    for i, line in enumerate(lines):
        stripped = line.strip()
        if stripped.lower().startswith("subject:"):
            subject = stripped[8:].strip()
            body = "\n".join(lines[i + 1:]).strip()
            return subject, body
    return "", text


def generate_emails(
    contacts_df: pd.DataFrame,
    context: dict,
    cv_text: str,
    github_summary: str,
    progress_callback: Optional[Callable[[int, int, str, str, Optional[str], Optional[str]], None]] = None,
) -> pd.DataFrame:
    """Generate outreach emails for each contact.

    progress_callback(index, total, name, company, subject, body):
        called after each contact — subject/body are None on error.
    """
    api_key = os.getenv("GROQ_API_KEY") or context.get("groq_api_key")
    if not api_key:
        raise ValueError("GROQ_API_KEY not set. Add it to .env or context.yaml.")

    client = Groq(api_key=api_key)
    system_prompt = build_system_prompt(context, cv_text, github_summary)
    model = context.get("model", "llama-3.3-70b-versatile")

    results = []
    total = len(contacts_df)

    def _default_progress(i, total, name, company, subject, body):
        display = f"{name} @ {company}" if company else name
        if subject is not None:
            print(f"[{i}/{total}] {display} ... done")
        else:
            print(f"[{i}/{total}] {display} ... ERROR")

    cb = progress_callback or _default_progress

    for i, (_, row) in enumerate(contacts_df.iterrows(), 1):
        name = str(row.get("Name", "")).strip()
        company = str(row.get("Company", "")).strip()
        role = str(row.get("Role", "")).strip()
        email_addr = str(row.get("Email", "")).strip()
        linkedin = str(row.get("LinkedIn", "")).strip()
        notes = str(row.get("Notes", "")).strip()

        contact_block = f"Name: {name}\nCompany: {company}\nTheir role: {role}"
        if notes and notes.lower() != "nan":
            contact_block += f"\nExtra context: {notes}"
        if linkedin and linkedin.lower() != "nan":
            contact_block += f"\nLinkedIn: {linkedin}"

        try:
            response = client.chat.completions.create(
                model=model,
                max_tokens=500,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {
                        "role": "user",
                        "content": (
                            "Write the outreach email now. Output ONLY the subject line "
                            "and body — no preamble, no explanation.\n\n"
                            f"RECIPIENT:\n{contact_block}"
                        ),
                    },
                ],
            )

            raw = response.choices[0].message.content.strip()
            subject, body = _split_subject_body(raw)
            cb(i, total, name, company, subject, body)

            results.append(
                {
                    **{k: row.get(k, "") for k in contacts_df.columns},
                    "Generated_Subject": subject,
                    "Generated_Email": body,
                    "Status": "Done",
                }
            )

        except Exception as e:
            cb(i, total, name, company, None, str(e))
            results.append(
                {
                    **{k: row.get(k, "") for k in contacts_df.columns},
                    "Generated_Subject": "",
                    "Generated_Email": f"ERROR: {e}",
                    "Status": "Error",
                }
            )

    return pd.DataFrame(results)
