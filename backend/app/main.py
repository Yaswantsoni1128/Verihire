"""FastAPI application entry point."""

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.api.deps import oauth2_scheme  # noqa: F401  (ensures OpenAPI security scheme)
from app.api.routes.auth import router as auth_router
from app.api.routes.application import router as application_router
from app.api.routes.eligibility import router as eligibility_router
from app.api.routes.interview import router as interview_router
from app.api.routes.job import router as job_router
from app.api.routes.notification import router as notification_router
from app.api.routes.verify import router as verify_router
from app.api.routes.candidates import router as candidates_router
from app.api.routes.cases import router as cases_router
from app.api.routes.documents import router as documents_router
from app.api.routes.audit_logs import router as audit_logs_router
from app.api.routes.dashboard import router as dashboard_router
from app.api.routes.company import router as company_router
from app.api.routes.contact import router as contact_router
from app.models.company import CompanyProfile, ContactMessage  # noqa: F401
from app.core.config import settings
from app.core.database import SessionLocal, engine
from app.core.errors import install_exception_handlers
from app.models.base import BaseModel

logger = logging.getLogger(__name__)

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    docs_url="/docs",
    redoc_url="/redoc",
    debug=settings.debug,
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API routes
app.include_router(auth_router)
app.include_router(job_router)
app.include_router(eligibility_router)
app.include_router(application_router)
app.include_router(notification_router)
app.include_router(interview_router)
app.include_router(verify_router)
app.include_router(candidates_router)
app.include_router(cases_router)
app.include_router(documents_router)
app.include_router(audit_logs_router)
app.include_router(dashboard_router)
app.include_router(company_router)
app.include_router(contact_router)
install_exception_handlers(app)


@app.on_event("startup")
def seed_default_roles() -> None:
    """Seed default roles if they do not exist."""
    from app.models.user import Role

    db = SessionLocal()
    try:
        default_roles = [
            ("candidate", "Candidate applying for jobs"),
            ("recruiter", "Recruiter managing job postings and applications"),
            ("reviewer", "Verification reviewer inspecting flagged cases"),
            ("admin", "Administrator managing users and system configuration"),
        ]
        existing = {r.name for r in db.query(Role).all()}
        for name, description in default_roles:
            if name not in existing:
                db.add(Role(name=name, description=description))
        if any(name not in existing for name, _ in default_roles):
            db.commit()
            logger.info("Seeded default roles")
    except Exception as exc:
        logger.warning("Role seeding skipped: %s", exc)
        db.rollback()
    finally:
        db.close()

# Ensure tables exist when run directly (Alembic is the source of truth in prod)
BaseModel.metadata.create_all(bind=engine)

logger.info("Started %s v%s", settings.app_name, settings.app_version)
