import io
import json
from typing import Optional

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import Contact, OutreachSession
from backend.schemas import ContactOut, ContactPatch, ContactsPage
from datetime import datetime

router = APIRouter(prefix="/api/sessions/{session_id}/contacts", tags=["contacts"])


@router.get("", response_model=ContactsPage)
def list_contacts(
    session_id: int,
    status: Optional[str] = None,
    page: int = 1,
    page_size: int = 50,
    db: Session = Depends(get_db),
):
    s = db.get(OutreachSession, session_id)
    if not s:
        raise HTTPException(404, "Session not found")

    query = db.query(Contact).filter(Contact.session_id == session_id)
    if status and status != "all":
        if status in ("pending", "generated", "error"):
            query = query.filter(Contact.generation_status == status)
        elif status in ("unsent", "sent", "blocked"):
            query = query.filter(Contact.send_status == status)

    total = query.count()
    items = query.order_by(Contact.id).offset((page - 1) * page_size).limit(page_size).all()
    return ContactsPage(total=total, page=page, page_size=page_size, items=items)


@router.patch("/{contact_id}", response_model=ContactOut)
def update_contact(
    session_id: int,
    contact_id: int,
    patch: ContactPatch,
    db: Session = Depends(get_db),
):
    contact = db.query(Contact).filter(
        Contact.id == contact_id, Contact.session_id == session_id
    ).first()
    if not contact:
        raise HTTPException(404, "Contact not found")

    if patch.subject is not None:
        contact.subject = patch.subject
    if patch.body is not None:
        contact.body = patch.body
    contact.updated_at = datetime.utcnow()

    db.commit()
    db.refresh(contact)
    return contact


@router.get("/export")
def export_contacts(session_id: int, db: Session = Depends(get_db)):
    s = db.get(OutreachSession, session_id)
    if not s:
        raise HTTPException(404, "Session not found")

    contacts = db.query(Contact).filter(Contact.session_id == session_id).all()
    rows = []
    for c in contacts:
        raw = json.loads(c.raw_data or "{}")
        raw["Generated_Subject"] = c.subject
        raw["Generated_Email"] = c.body
        raw["Send_Status"] = c.send_status
        rows.append(raw)

    df = pd.DataFrame(rows)
    buf = io.BytesIO()
    df.to_excel(buf, index=False)
    buf.seek(0)

    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="outreach_session_{session_id}.xlsx"'},
    )
