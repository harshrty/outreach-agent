import asyncio
import json
from typing import Optional
from datetime import datetime

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException
from sse_starlette.sse import EventSourceResponse
from sqlalchemy.orm import Session

from backend.database import get_db, SessionLocal
from backend.models import Contact, OutreachSession
from backend.schemas import GenerateRequest
from core.email_generator import generate_emails, build_system_prompt

router = APIRouter(prefix="/api/sessions/{session_id}", tags=["generation"])

# Per-session queues for SSE streaming
_generation_queues: dict[int, asyncio.Queue] = {}


@router.post("/generate")
async def start_generation(
    session_id: int,
    req: GenerateRequest = GenerateRequest(),
    db: Session = Depends(get_db),
):
    s = db.get(OutreachSession, session_id)
    if not s:
        raise HTTPException(404, "Session not found")

    if not s.cv_text:
        raise HTTPException(400, "No CV text found in this session. Upload a CV when creating the session.")

    if session_id in _generation_queues:
        raise HTTPException(409, "Generation already in progress for this session")

    q: asyncio.Queue = asyncio.Queue()
    _generation_queues[session_id] = q

    s.status = "generating"
    db.commit()

    loop = asyncio.get_event_loop()
    asyncio.create_task(_run_generation(session_id, req.contact_ids, q, loop))

    return {"ok": True, "message": "Generation started"}


async def _run_generation(
    session_id: int,
    contact_ids: Optional[list[int]],
    q: asyncio.Queue,
    loop: asyncio.AbstractEventLoop,
):
    db = SessionLocal()
    try:
        s = db.get(OutreachSession, session_id)
        if not s:
            await q.put({"type": "error", "message": "Session not found"})
            return

        context = {
            "your_name": s.your_name,
            "github_url": s.github_url,
            "model": s.model,
            "additional_context": s.additional_context,
        }

        query = db.query(Contact).filter(Contact.session_id == session_id)
        if contact_ids:
            query = query.filter(Contact.id.in_(contact_ids))
        else:
            query = query.filter(Contact.generation_status == "pending")
        contacts = query.order_by(Contact.id).all()

        if not contacts:
            await q.put({"type": "complete", "generated_count": 0, "error_count": 0})
            return

        rows = [
            {
                "Name": c.name, "Company": c.company, "Role": c.role,
                "Email": c.email, "LinkedIn": c.linkedin, "Notes": c.notes,
                "_contact_id": c.id,
            }
            for c in contacts
        ]
        contacts_df = pd.DataFrame(rows)

        generated = 0
        errors = 0

        def progress_callback(i, total, name, company, subject, body):
            contact_id = int(contacts_df.iloc[i - 1]["_contact_id"])
            if subject is not None:
                event = {
                    "type": "done",
                    "contact_id": contact_id,
                    "subject": subject,
                    "body": body,
                    "index": i,
                    "total": total,
                }
            else:
                event = {
                    "type": "error",
                    "contact_id": contact_id,
                    "message": body,
                    "index": i,
                    "total": total,
                }
            loop.call_soon_threadsafe(q.put_nowait, event)

        def sync_generate():
            nonlocal generated, errors
            import os
            from groq import Groq
            from dotenv import load_dotenv
            load_dotenv()

            api_key = os.getenv("GROQ_API_KEY") or context.get("groq_api_key")
            if not api_key:
                loop.call_soon_threadsafe(
                    q.put_nowait,
                    {"type": "fatal", "message": "GROQ_API_KEY not set"}
                )
                return

            client = Groq(api_key=api_key)
            system_prompt = build_system_prompt(context, s.cv_text, s.github_summary or "")
            model = context.get("model", "llama-3.3-70b-versatile")
            total = len(contacts_df)

            from core.email_generator import _split_subject_body

            for i, (_, row) in enumerate(contacts_df.iterrows(), 1):
                contact_id = int(row["_contact_id"])
                name = str(row.get("Name", "")).strip()
                company = str(row.get("Company", "")).strip()
                role = str(row.get("Role", "")).strip()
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

                    # Update DB
                    c = db.get(Contact, contact_id)
                    if c:
                        c.subject = subject
                        c.body = body
                        c.generation_status = "generated"
                        c.updated_at = datetime.utcnow()
                    db.commit()

                    generated += 1
                    loop.call_soon_threadsafe(q.put_nowait, {
                        "type": "done",
                        "contact_id": contact_id,
                        "subject": subject,
                        "body": body,
                        "index": i,
                        "total": total,
                    })

                except Exception as e:
                    c = db.get(Contact, contact_id)
                    if c:
                        c.generation_status = "error"
                        c.generation_error = str(e)
                        c.updated_at = datetime.utcnow()
                    db.commit()

                    errors += 1
                    loop.call_soon_threadsafe(q.put_nowait, {
                        "type": "error",
                        "contact_id": contact_id,
                        "message": str(e),
                        "index": i,
                        "total": total,
                    })

        await loop.run_in_executor(None, sync_generate)

        # Update session status
        s.status = "done"
        db.commit()

        await q.put({"type": "complete", "generated_count": generated, "error_count": errors})

    except Exception as e:
        await q.put({"type": "fatal", "message": str(e)})
        s = db.get(OutreachSession, session_id)
        if s:
            s.status = "error"
            db.commit()
    finally:
        db.close()
        _generation_queues.pop(session_id, None)


@router.get("/generate/stream")
async def stream_generation(session_id: int):
    q = _generation_queues.get(session_id)
    if not q:
        raise HTTPException(404, "No active generation job for this session")

    async def event_generator():
        while True:
            event = await q.get()
            yield {"data": json.dumps(event)}
            if event.get("type") in ("complete", "fatal"):
                break

    return EventSourceResponse(event_generator())
