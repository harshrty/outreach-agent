# Outreach Agent

An AI-powered cold outreach tool with a local web dashboard. Upload your contacts spreadsheet, watch personalized emails get drafted contact-by-contact in real time, then edit and send them — individually or in bulk — from your browser.

Built with **Groq (Llama 3.3 70B)**, FastAPI, React, and SQLite.

---

## Screenshots

| Home | Campaign Dashboard | Edit Email |
|------|--------------------|------------|
| List all campaigns with stats | Table with live AI generation | Edit subject + body before sending |

---

## Features

- **Upload Excel / CSV** — supports Name, Company, Role, Email, LinkedIn, Notes columns
- **AI email drafting** — 120–160 word personalized emails, streamed row-by-row as they generate
- **Edit before sending** — click Edit on any row to tweak the subject or body
- **Send one-by-one or bulk send** — with real-time progress via SSE
- **Export** — download the full campaign as Excel
- **CLI mode** — still works as `python main.py` without the dashboard

---

## Quick Start (5 minutes)

### Prerequisites

- Python 3.10+
- Node.js 18+
- A free [Groq API key](https://console.groq.com/keys)
- A Gmail account (or any SMTP provider) for sending emails

---

### 1. Clone & install

```bash
git clone https://github.com/harshrty/outreach-agent.git
cd outreach-agent

# Create a Python virtual environment
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install Python dependencies
pip install -r requirements.txt

# Install frontend dependencies
cd frontend && npm install && cd ..
```

---

### 2. Add your Groq API key

```bash
cp .env.example .env
```

Open `.env` and paste your key:

```env
GROQ_API_KEY=gsk_your_key_here
```

Get a free key from [console.groq.com/keys](https://console.groq.com/keys) — no credit card required.

---

### 3. Start the dashboard

```bash
bash run_dev.sh
```

This starts:
- Backend API at `http://localhost:8000`
- Frontend dashboard at **`http://localhost:5173`** ← open this in your browser

Or run them separately:

```bash
# Terminal 1
source venv/bin/activate
uvicorn backend.main:app --reload --port 8000

# Terminal 2
cd frontend && npm run dev
```

---

### 4. Using the dashboard

#### Step 1 — Prepare your contacts spreadsheet

Create an Excel (`.xlsx`) or CSV file with these columns:

| Column | Required | Description |
|--------|----------|-------------|
| Name | ✅ | Full name of the person you're emailing |
| Company | ✅ | Their company |
| Role | ✅ | Their job title |
| Email | ✅ | Their email address |
| LinkedIn | ✗ | Their LinkedIn URL (improves personalization) |
| Notes | ✗ | Any detail about them — e.g. *"Led their data team from 2 to 20 people"* |

> **Tip:** The `Notes` column is the most powerful field. One specific detail makes each email feel hand-written.

Generate a sample file to see the format:
```bash
python create_sample_contacts.py
```

#### Step 2 — Create a campaign

1. Open `http://localhost:5173`
2. Click **New Campaign**
3. Upload your contacts file + (optionally) your CV/resume as PDF
4. Fill in your name, GitHub URL, and any extra context about your job search
5. Click **Create Campaign**

#### Step 3 — Generate emails

Click **⚡ Generate N emails** — watch each row fill in live as the AI drafts them.

#### Step 4 — Edit & send

- Click **👁 Preview** to read an email before sending
- Click **✏️ Edit** to change the subject or body
- Click **Send** on a single row, or use **Send all** to bulk-send

#### Step 5 — Configure SMTP (for sending)

Go to **Settings → Email Account** and enter your SMTP credentials.

**For Gmail:** use an [App Password](https://support.google.com/accounts/answer/185833) (not your main password). Settings:
```
Host: smtp.gmail.com
Port: 587
Use STARTTLS: ✓
```

---

## CLI mode (no dashboard)

If you prefer the original command-line workflow:

```bash
cp context.template.yaml context.yaml
# Fill in context.yaml with your name, cv_path, github_url, etc.

source venv/bin/activate
python main.py
# → saves outreach_output_TIMESTAMP.xlsx
```

---

## Project structure

```
outreach-agent/
├── main.py                  # CLI entry point
├── run_dev.sh               # Start both servers with one command
├── requirements.txt
│
├── core/                    # Business logic (shared by CLI and API)
│   ├── config.py            # Load context.yaml
│   ├── cv_parser.py         # Parse PDF/TXT resume
│   ├── github_fetcher.py    # Fetch GitHub profile + top repos
│   ├── email_generator.py   # Groq LLM email drafting
│   └── email_sender.py      # SMTP sending
│
├── backend/                 # FastAPI REST API
│   ├── main.py              # App, CORS, routes
│   ├── database.py          # SQLite + SQLAlchemy
│   ├── models.py            # ORM models (Session, Contact, SmtpConfig)
│   ├── schemas.py           # Pydantic request/response shapes
│   ├── crypto.py            # Fernet encryption for SMTP password
│   └── routers/
│       ├── sessions.py      # Upload contacts + CV, create campaigns
│       ├── contacts.py      # List, edit, export contacts
│       ├── generation.py    # Trigger AI generation + SSE stream
│       ├── sending.py       # Send one / bulk send + SSE stream
│       └── settings.py      # SMTP config, default profile
│
└── frontend/                # React + Vite + Tailwind
    └── src/
        ├── pages/
        │   ├── HomePage.tsx     # Campaign list
        │   ├── SessionPage.tsx  # Dashboard table
        │   └── SettingsPage.tsx # SMTP + profile settings
        └── components/
            ├── NewSessionModal.tsx
            ├── ContactsTable.tsx
            ├── EmailEditModal.tsx
            ├── BulkSendToolbar.tsx
            └── GenerationProgressBar.tsx
```

---

## How the AI email drafting works

For each contact the agent sends Groq:
- Your full CV text
- Your top GitHub repos (fetched automatically)
- Any extra context you provided
- The contact's name, company, role, and notes

The LLM drafts a 120–160 word email with:
- A specific hook about **their** company (first sentence)
- 1–2 relevant things from your background
- A soft ask (referral, intro, or open roles)
- Mention of "resume attached"

The system prompt (CV + GitHub) is passed once and cached — subsequent emails are fast and cheap.

---

## Cost estimate

Groq is free up to generous rate limits. If you hit limits or want guaranteed throughput, paid plans start at ~$0.002–$0.004 per email.

---

## Troubleshooting

**`GROQ_API_KEY not set`** — Make sure `.env` exists with your key and you activated the venv.

**`Address already in use` on port 8000** — Something else is using that port. Change to `--port 8001` in `run_dev.sh` and update `frontend/vite.config.ts` proxy target.

**Gmail "Username and Password not accepted"** — You need to use an App Password, not your Gmail password. [Create one here](https://support.google.com/accounts/answer/185833).

**CV not parsing** — Make sure your PDF uses selectable text (not a scanned image). Try saving it as a new PDF from Word/Google Docs.

---

## Contributing

PRs welcome. Areas to improve:
- LinkedIn InMail variant generation
- Follow-up email scheduling
- CRM integrations (HubSpot, Notion, Airtable)
- Multiple CV/persona profiles per campaign
