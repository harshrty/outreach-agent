import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart


def send_email(smtp_cfg: dict, to_addr: str, subject: str, body: str, from_name: str) -> None:
    """Send a plain-text email via SMTP.

    smtp_cfg keys: host, port, username, password, use_tls
    """
    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = f"{from_name} <{smtp_cfg['username']}>"
    msg["To"] = to_addr
    msg.attach(MIMEText(body, "plain"))

    with smtplib.SMTP(smtp_cfg["host"], smtp_cfg["port"], timeout=30) as s:
        if smtp_cfg.get("use_tls", True):
            s.starttls()
        s.login(smtp_cfg["username"], smtp_cfg["password"])
        s.sendmail(smtp_cfg["username"], to_addr, msg.as_string())


def test_smtp_connection(smtp_cfg: dict) -> None:
    """Open and immediately close an SMTP connection to verify credentials."""
    with smtplib.SMTP(smtp_cfg["host"], smtp_cfg["port"], timeout=10) as s:
        if smtp_cfg.get("use_tls", True):
            s.starttls()
        s.login(smtp_cfg["username"], smtp_cfg["password"])
