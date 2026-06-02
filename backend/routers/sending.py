import asyncio
import json
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sse_starlette.sse import EventSourceResponse
from sqlalchemy.orm import Session

from backend.database import get_db, SessionLocal
from backend.models import Contact, OutreachSession, SmtpConfig
from backend.schemas import BulkSendRequest
from backend.crypto import decrypt
from backend.guard import check_flags, record_sent
from core.email_sender import send_email

router = APIRouter(prefix="/api/sessions/{session_id}/send", tags=["sending"])

_send_queues: dict[int, asyncio.Queue] = {}


def _get_smtp_dict(db: Session) -> dict:
    cfg = db.get(SmtpConfig, 1)
    if not cfg or not cfg.username or not cfg.password_enc:
        raise HTTPException(400, "SMTP not configured. Go to Settings and add your email credentials.")
    return {
        "host": cfg.host,
        "port": cfg.port,
        "username": cfg.username,
        "password": decrypt(cfg.password_enc),
        "use_tls": cfg.use_tls,
    }


@router.post("/one")
def send_one(session_id: int, body: dict, db: Session = Depends(get_db)):
    contact_id = body.get("contact_id")
    if not contact_id:
        raise HTTPException(400, "contact_id required")

    contact = db.query(Contact).filter(
        Contact.id == contact_id, Contact.session_id == session_id
    ).first()
    if not contact:
        raise HTTPException(404, "Contact not found")
    if contact.send_status == "sent":
        raise HTTPException(409, "Already sent")
    if not contact.subject or not contact.body:
        raise HTTPException(400, "Email not yet generated for this contact")

    # Guard: blacklist check
    flags = check_flags(contact.email, db)
    if flags["blacklisted"]:
        contact.send_status = "blocked"
        db.commit()
        raise HTTPException(403, f"{contact.email} is on the blacklist")

    smtp = _get_smtp_dict(db)
    s = db.get(OutreachSession, session_id)

    try:
        send_email(smtp, contact.email, contact.subject, contact.body, s.your_name)
        contact.send_status = "sent"
        contact.sent_at = datetime.utcnow()
        contact.send_error = ""
        record_sent(contact.email, session_id, contact.name, db)
    except Exception as e:
        contact.send_status = "error"
        contact.send_error = str(e)
        db.commit()
        raise HTTPException(500, f"Failed to send: {e}")

    db.commit()
    return {"ok": True}


@router.post("/bulk")
async def send_bulk(
    session_id: int,
    req: BulkSendRequest,
    db: Session = Depends(get_db),
):
    if session_id in _send_queues:
        raise HTTPException(409, "Bulk send already in progress")

    q: asyncio.Queue = asyncio.Queue()
    _send_queues[session_id] = q

    loop = asyncio.get_event_loop()
    smtp = _get_smtp_dict(db)
    s = db.get(OutreachSession, session_id)
    from_name = s.your_name if s else "Sender"

    asyncio.create_task(_run_bulk_send(session_id, req.contact_ids, smtp, from_name, q, loop))
    return {"ok": True, "queued": len(req.contact_ids)}


async def _run_bulk_send(
    session_id: int,
    contact_ids: list[int],
    smtp: dict,
    from_name: str,
    q: asyncio.Queue,
    loop: asyncio.AbstractEventLoop,
):
    db = SessionLocal()
    sent = 0
    errors = 0
    blocked = 0
    try:
        for contact_id in contact_ids:
            contact = db.query(Contact).filter(
                Contact.id == contact_id, Contact.session_id == session_id
            ).first()

            if not contact or contact.send_status == "sent":
                continue

            # Guard: skip blacklisted
            flags = check_flags(contact.email, db)
            if flags["blacklisted"]:
                contact.send_status = "blocked"
                db.commit()
                blocked += 1
                loop.call_soon_threadsafe(q.put_nowait, {
                    "type": "blocked", "contact_id": contact_id,
                    "message": f"{contact.email} is blacklisted"
                })
                continue

            def do_send(c=contact):
                send_email(smtp, c.email, c.subject, c.body, from_name)

            try:
                await loop.run_in_executor(None, do_send)
                contact.send_status = "sent"
                contact.sent_at = datetime.utcnow()
                contact.send_error = ""
                record_sent(contact.email, session_id, contact.name, db)
                db.commit()
                sent += 1
                loop.call_soon_threadsafe(q.put_nowait, {"type": "sent", "contact_id": contact_id})
            except Exception as e:
                contact.send_status = "error"
                contact.send_error = str(e)
                db.commit()
                errors += 1
                loop.call_soon_threadsafe(q.put_nowait, {
                    "type": "error", "contact_id": contact_id, "message": str(e)
                })

    finally:
        db.close()
        await q.put({"type": "done", "sent_count": sent, "error_count": errors, "blocked_count": blocked})
        _send_queues.pop(session_id, None)


@router.get("/stream")
async def stream_sending(session_id: int):
    q = _send_queues.get(session_id)
    if not q:
        raise HTTPException(404, "No active send job for this session")

    async def event_generator():
        while True:
            event = await q.get()
            yield {"data": json.dumps(event)}
            if event.get("type") == "done":
                break

    return EventSourceResponse(event_generator())
