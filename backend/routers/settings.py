from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import SmtpConfig
from backend.schemas import SmtpConfigOut, SmtpConfigIn, ContextSettingsOut, ContextSettingsIn
from backend.crypto import encrypt, decrypt
from core.email_sender import test_smtp_connection

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("/smtp", response_model=SmtpConfigOut)
def get_smtp(db: Session = Depends(get_db)):
    cfg = db.get(SmtpConfig, 1)
    if not cfg:
        return SmtpConfigOut(host="smtp.gmail.com", port=587, username="", use_tls=True, configured=False)
    return SmtpConfigOut(
        host=cfg.host,
        port=cfg.port,
        username=cfg.username,
        use_tls=cfg.use_tls,
        configured=bool(cfg.username and cfg.password_enc),
    )


@router.put("/smtp")
def update_smtp(body: SmtpConfigIn, db: Session = Depends(get_db)):
    cfg = db.get(SmtpConfig, 1)
    if not cfg:
        cfg = SmtpConfig(id=1)
        db.add(cfg)

    cfg.host = body.host
    cfg.port = body.port
    cfg.username = body.username
    cfg.password_enc = encrypt(body.password)
    cfg.use_tls = body.use_tls
    db.commit()
    return {"ok": True}


@router.post("/smtp/test")
def test_smtp(db: Session = Depends(get_db)):
    cfg = db.get(SmtpConfig, 1)
    if not cfg or not cfg.username or not cfg.password_enc:
        raise HTTPException(400, "SMTP not configured")

    smtp_dict = {
        "host": cfg.host,
        "port": cfg.port,
        "username": cfg.username,
        "password": decrypt(cfg.password_enc),
        "use_tls": cfg.use_tls,
    }
    try:
        test_smtp_connection(smtp_dict)
        return {"ok": True}
    except Exception as e:
        return {"ok": False, "error": str(e)}


# Context settings (default profile for new sessions)
_context_defaults: dict = {
    "your_name": "",
    "github_url": "",
    "model": "llama-3.3-70b-versatile",
    "additional_context": "",
}


@router.get("/context", response_model=ContextSettingsOut)
def get_context():
    return _context_defaults


@router.put("/context")
def update_context(body: ContextSettingsIn):
    _context_defaults.update(body.dict())
    return {"ok": True}
