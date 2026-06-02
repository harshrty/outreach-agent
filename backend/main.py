from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path
import sqlalchemy

from backend.database import engine
from backend.models import Base
from backend.routers import sessions, contacts, generation, sending, settings
from backend.routers import blacklist


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    # Safe incremental migrations for existing DBs
    migrations = [
        "ALTER TABLE contacts ADD COLUMN raw_data TEXT DEFAULT '{}'",
        "ALTER TABLE contacts ADD COLUMN flags TEXT DEFAULT '{}'",
        "ALTER TABLE sessions ADD COLUMN email_col VARCHAR DEFAULT 'Email'",
    ]
    with engine.connect() as conn:
        for stmt in migrations:
            try:
                conn.execute(sqlalchemy.text(stmt))
                conn.commit()
            except Exception:
                pass  # column already exists — safe to ignore
    yield


app = FastAPI(title="Outreach Agent API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(sessions.router)
app.include_router(contacts.router)
app.include_router(generation.router)
app.include_router(sending.router)
app.include_router(settings.router)
app.include_router(blacklist.router)

# Serve built frontend in production
frontend_dist = Path(__file__).parent.parent / "frontend" / "dist"
if frontend_dist.exists():
    app.mount("/", StaticFiles(directory=str(frontend_dist), html=True), name="static")
