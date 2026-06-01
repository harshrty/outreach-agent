import os
import base64
from cryptography.fernet import Fernet
from dotenv import load_dotenv, set_key
from pathlib import Path

load_dotenv()

_fernet: Fernet | None = None


def _get_fernet() -> Fernet:
    global _fernet
    if _fernet:
        return _fernet

    key = os.getenv("SMTP_SECRET_KEY")
    if not key:
        key = Fernet.generate_key().decode()
        env_path = Path(".env")
        if env_path.exists():
            set_key(str(env_path), "SMTP_SECRET_KEY", key)
        else:
            env_path.write_text(f"SMTP_SECRET_KEY={key}\n")
        os.environ["SMTP_SECRET_KEY"] = key

    _fernet = Fernet(key.encode() if isinstance(key, str) else key)
    return _fernet


def encrypt(plaintext: str) -> str:
    if not plaintext:
        return ""
    return _get_fernet().encrypt(plaintext.encode()).decode()


def decrypt(ciphertext: str) -> str:
    if not ciphertext:
        return ""
    return _get_fernet().decrypt(ciphertext.encode()).decode()
