from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class ContactOut(BaseModel):
    id: int
    session_id: int
    name: str
    email: str
    raw_data: str = "{}"
    flags: str = "{}"
    subject: str
    body: str
    generation_status: str
    send_status: str
    generation_error: str
    send_error: str
    sent_at: Optional[datetime]
    created_at: datetime

    class Config:
        from_attributes = True


class ContactsPage(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[ContactOut]


class ContactPatch(BaseModel):
    subject: Optional[str] = None
    body: Optional[str] = None


class SessionOut(BaseModel):
    id: int
    name: str
    your_name: str
    github_url: str
    model: str
    additional_context: str
    status: str
    created_at: datetime
    contact_count: int = 0
    generated_count: int = 0
    sent_count: int = 0

    class Config:
        from_attributes = True


class SessionDetail(SessionOut):
    contacts: list[ContactOut] = []


class SmtpConfigOut(BaseModel):
    host: str
    port: int
    username: str
    use_tls: bool
    configured: bool

    class Config:
        from_attributes = True


class SmtpConfigIn(BaseModel):
    host: str
    port: int
    username: str
    password: str
    use_tls: bool = True


class ContextSettingsOut(BaseModel):
    your_name: str
    github_url: str
    model: str
    additional_context: str


class ContextSettingsIn(BaseModel):
    your_name: str
    github_url: str = ""
    model: str = "llama-3.3-70b-versatile"
    additional_context: str = ""


class BulkSendRequest(BaseModel):
    contact_ids: list[int]


class GenerateRequest(BaseModel):
    contact_ids: Optional[list[int]] = None
