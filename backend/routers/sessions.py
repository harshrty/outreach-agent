import os
import io
import json
import shutil
from pathlib import Path
from datetime import datetime
from typing import Optional

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import OutreachSession, Contact
from backend.schemas import SessionOut, SessionDetail
from backend.guard import check_flags_bulk
from core.cv_parser import parse_cv
from core.github_fetcher import fetch_github_info
from core.email_generator import detect_email_col

router = APIRouter(prefix="/api/sessions", tags=["sessions"])

UPLOADS_DIR = Path(__file__).parent.parent / "uploads"
UPLOADS_DIR.mkdir(exist_ok=True)


def _session_out(s: OutreachSession) -> dict:
    return {
        "id": s.id,
        "name": s.name,
        "your_name": s.your_name,
        "github_url": s.github_url or "",
        "model": s.model or "llama-3.3-70b-versatile",
        "additional_context": s.additional_context or "",
        "status": s.status,
        "created_at": s.created_at,
        "contact_count": len(s.contacts),
        "generated_count": sum(1 for c in s.contacts if c.generation_status == "generated"),
        "sent_count": sum(1 for c in s.contacts if c.send_status == "sent"),
    }


@router.get("", response_model=list[SessionOut])
def list_sessions(db: Session = Depends(get_db)):
    sessions = db.query(OutreachSession).order_by(OutreachSession.created_at.desc()).all()
    return [_session_out(s) for s in sessions]


@router.get("/{session_id}", response_model=SessionDetail)
def get_session(session_id: int, db: Session = Depends(get_db)):
    s = db.get(OutreachSession, session_id)
    if not s:
        raise HTTPException(404, "Session not found")
    result = _session_out(s)
    result["contacts"] = s.contacts
    return result


@router.post("", response_model=SessionOut)
async def create_session(
    contacts_file: UploadFile = File(...),
    cv_file: Optional[UploadFile] = File(None),
    your_name: str = Form(...),
    github_url: str = Form(""),
    model: str = Form("llama-3.3-70b-versatile"),
    additional_context: str = Form(""),
    db: Session = Depends(get_db),
):
    # Read contacts file
    contents = await contacts_file.read()
    filename = contacts_file.filename or "contacts.xlsx"

    try:
        if filename.endswith(".csv"):
            contacts_df = pd.read_csv(io.BytesIO(contents))
        else:
            contacts_df = pd.read_excel(io.BytesIO(contents))
    except Exception as e:
        raise HTTPException(400, f"Could not parse contacts file: {e}")

    email_col = detect_email_col(contacts_df)
    if not email_col:
        raise HTTPException(
            400,
            "Could not find an email column. Make sure at least one column contains "
            "email addresses (e.g. a column named 'Email', 'Mail', or values like 'user@example.com')."
        )

    # Parse CV if provided
    cv_text = ""
    if cv_file:
        cv_contents = await cv_file.read()
        cv_filename = cv_file.filename or "cv.pdf"
        tmp_cv = UPLOADS_DIR / f"tmp_{cv_filename}"
        tmp_cv.write_bytes(cv_contents)
        try:
            cv_text = parse_cv(str(tmp_cv))
        finally:
            tmp_cv.unlink(missing_ok=True)

    # Fetch GitHub info
    github_summary = ""
    if github_url:
        github_summary = fetch_github_info(github_url)

    # Create session
    session_name = f"Batch – {datetime.utcnow().strftime('%Y-%m-%d %H:%M')}"
    db_session = OutreachSession(
        name=session_name,
        your_name=your_name,
        github_url=github_url,
        model=model,
        additional_context=additional_context,
        cv_text=cv_text,
        github_summary=github_summary,
        email_col=email_col,
        status="pending",
    )
    db.add(db_session)
    db.flush()

    # Bulk-check all emails against sent_history + blacklist before inserting
    all_emails = []
    for _, row in contacts_df.iterrows():
        v = str(row.get(email_col, "")).strip()
        all_emails.append("" if v.lower() == "nan" else v)
    flags_map = check_flags_bulk(all_emails, db)

    duplicate_count = sum(1 for f in flags_map.values() if f["already_sent"])
    blocked_count = sum(1 for f in flags_map.values() if f["blacklisted"])

    # Create contacts — store all columns in raw_data, detect email dynamically
    for (_, row), email_val in zip(contacts_df.iterrows(), all_emails):
        def safe(v):
            s = str(v).strip()
            return "" if s.lower() == "nan" else s

        # Best-effort display name from common column names
        name = ""
        for nc in ("Name", "name", "Full Name", "full_name", "Contact Name", "Contact", "First Name"):
            if nc in row and safe(row[nc]):
                name = safe(row[nc])
                break

        # Store all columns as JSON for flexible LLM use
        raw = {col: safe(row[col]) for col in contacts_df.columns}

        contact_flags = flags_map.get(email_val, {"already_sent": False, "blacklisted": False})
        initial_send_status = "blocked" if contact_flags["blacklisted"] else "unsent"

        contact = Contact(
            session_id=db_session.id,
            name=name,
            email=email_val,
            raw_data=json.dumps(raw),
            flags=json.dumps(contact_flags),
            send_status=initial_send_status,
        )
        db.add(contact)

    db.commit()
    db.refresh(db_session)
    result = _session_out(db_session)
    result["duplicate_count"] = duplicate_count
    result["blocked_count"] = blocked_count
    return result


@router.delete("/{session_id}")
def delete_session(session_id: int, db: Session = Depends(get_db)):
    s = db.get(OutreachSession, session_id)
    if not s:
        raise HTTPException(404, "Session not found")
    db.delete(s)
    db.commit()
    return {"ok": True}
