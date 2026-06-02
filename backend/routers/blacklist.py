from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import BlacklistEntry, SentHistory

router = APIRouter(prefix="/api/blacklist", tags=["blacklist"])


class BlacklistIn(BaseModel):
    value: str   # email address or @domain.com
    reason: str = ""


class BlacklistOut(BaseModel):
    id: int
    value: str
    reason: str
    added_at: str

    class Config:
        from_attributes = True


class CheckRequest(BaseModel):
    emails: list[str]


@router.get("", response_model=list[BlacklistOut])
def list_blacklist(db: Session = Depends(get_db)):
    entries = db.query(BlacklistEntry).order_by(BlacklistEntry.added_at.desc()).all()
    return [BlacklistOut(id=e.id, value=e.value, reason=e.reason, added_at=e.added_at.isoformat()) for e in entries]


@router.post("", response_model=BlacklistOut)
def add_to_blacklist(body: BlacklistIn, db: Session = Depends(get_db)):
    value = body.value.strip().lower()
    if not value:
        raise HTTPException(400, "value is required")
    existing = db.query(BlacklistEntry).filter(BlacklistEntry.value == value).first()
    if existing:
        raise HTTPException(409, f"'{value}' is already in the blacklist")
    entry = BlacklistEntry(value=value, reason=body.reason)
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return BlacklistOut(id=entry.id, value=entry.value, reason=entry.reason, added_at=entry.added_at.isoformat())


@router.delete("/{entry_id}")
def remove_from_blacklist(entry_id: int, db: Session = Depends(get_db)):
    entry = db.get(BlacklistEntry, entry_id)
    if not entry:
        raise HTTPException(404, "Entry not found")
    db.delete(entry)
    db.commit()
    return {"ok": True}


@router.get("/stats")
def get_stats(db: Session = Depends(get_db)):
    blacklist_count = db.query(BlacklistEntry).count()
    history_count = db.query(SentHistory).count()
    unique_sent = db.query(SentHistory.email).distinct().count()
    return {
        "blacklist_count": blacklist_count,
        "history_total": history_count,
        "unique_emails_sent": unique_sent,
    }
