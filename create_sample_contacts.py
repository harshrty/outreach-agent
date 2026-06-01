"""Run this once to create a sample contacts.xlsx template."""
import pandas as pd

sample = pd.DataFrame(
    [
        {
            "Name": "Priya Sharma",
            "Company": "Zepto",
            "Role": "Head of Growth",
            "Email": "priya@zepto.com",
            "LinkedIn": "https://linkedin.com/in/priyasharma",
            "Notes": "Led Zepto's dark-store expansion from 10 to 100 cities",
        },
        {
            "Name": "Rahul Mehta",
            "Company": "Meesho",
            "Role": "VP Product",
            "Email": "rahul.mehta@meesho.com",
            "LinkedIn": "",
            "Notes": "",
        },
        {
            "Name": "Ananya Kapoor",
            "Company": "CRED",
            "Role": "Director of Marketing",
            "Email": "ananya@cred.club",
            "LinkedIn": "https://linkedin.com/in/ananyakapoor",
            "Notes": "Previously at BCG, speaks at marketing conferences",
        },
    ]
)

sample.to_excel("contacts.xlsx", index=False)
print("contacts.xlsx created — open it and replace the sample rows with your real contacts.")
print()
print("Columns:")
print("  Name        — decision maker's full name")
print("  Company     — their company")
print("  Role        — their job title")
print("  Email       — their email address")
print("  LinkedIn    — their LinkedIn URL (optional)")
print("  Notes       — anything specific about them you want the AI to use (optional)")
