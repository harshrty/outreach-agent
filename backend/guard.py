"""Shared helpers for the duplicate / blacklist guard."""
from sqlalchemy.orm import Session as DbSession
from backend.models import SentHistory, BlacklistEntry


def normalize(email: str) -> str:
    return email.strip().lower()


def _is_blacklisted(email: str, db: DbSession) -> bool:
    email_lower = normalize(email)
    domain = "@" + email_lower.split("@")[-1] if "@" in email_lower else None
    entries = db.query(BlacklistEntry).all()
    for e in entries:
        v = e.value.strip().lower()
        if v == email_lower:
            return True
        if domain and v == domain:
            return True
    return False


def _was_sent(email: str, db: DbSession) -> bool:
    email_lower = normalize(email)
    return db.query(SentHistory).filter(SentHistory.email == email_lower).first() is not None


def check_flags(email: str, db: DbSession) -> dict:
    """Return {"blacklisted": bool, "already_sent": bool}."""
    return {
        "blacklisted": _is_blacklisted(email, db),
        "already_sent": _was_sent(email, db),
    }


def check_flags_bulk(emails: list[str], db: DbSession) -> dict[str, dict]:
    """Return {email: {"blacklisted": bool, "already_sent": bool}} for a list."""
    # Load all blacklist entries once
    entries = [(e.value.strip().lower(), e) for e in db.query(BlacklistEntry).all()]
    # Load all sent history for these specific emails
    normalized = [normalize(e) for e in emails]
    sent_set = {
        r.email for r in db.query(SentHistory).filter(SentHistory.email.in_(normalized)).all()
    }

    result = {}
    for original, norm in zip(emails, normalized):
        domain = "@" + norm.split("@")[-1] if "@" in norm else None
        blacklisted = any(
            v == norm or (domain and v == domain)
            for v, _ in entries
        )
        result[original] = {
            "blacklisted": blacklisted,
            "already_sent": norm in sent_set,
        }
    return result


def record_sent(email: str, session_id: int, contact_name: str, db: DbSession) -> None:
    """Append to sent_history. Idempotent per session."""
    email_lower = normalize(email)
    existing = db.query(SentHistory).filter(
        SentHistory.email == email_lower,
        SentHistory.session_id == session_id,
    ).first()
    if not existing:
        db.add(SentHistory(email=email_lower, session_id=session_id, contact_name=contact_name))
