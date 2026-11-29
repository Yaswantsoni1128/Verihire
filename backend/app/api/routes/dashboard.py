"""API routes for dashboard metrics."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.application import Application
from app.models.candidate import Candidate
from app.models.user import User
from app.models.verification_case import VerificationCase

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/metrics")
def get_dashboard_metrics(db: Session = Depends(get_db)):
    """Get dashboard metrics."""
    total_candidates = db.query(Candidate).count()
    total_cases = db.query(VerificationCase).count()
    cases_awaiting_review = (
        db.query(VerificationCase)
        .filter(VerificationCase.status == "review_required")
        .count()
    )
    matched_cases = (
        db.query(VerificationCase)
        .filter(VerificationCase.overall_match == True)  # noqa: E712
        .count()
    )
    mismatch_cases = (
        db.query(VerificationCase)
        .filter(VerificationCase.overall_match == False)  # noqa: E712
        .count()
    )
    return {
        "total_candidates": total_candidates,
        "total_cases": total_cases,
        "cases_awaiting_review": cases_awaiting_review,
        "matched_cases": matched_cases,
        "mismatch_cases": mismatch_cases,
    }


@router.get("/recruiter-metrics")
def get_recruiter_metrics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Application metrics scoped to jobs managed by the current recruiter."""
    if current_user.role.name not in ("recruiter", "admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions",
        )
    query = db.query(Application)
    if current_user.role.name == "recruiter":
        query = query.join(Application.job).filter(Application.job.created_by == current_user.id)
    total_applications = query.count()
    by_status = (
        db.query(Application.status, func.count(Application.id))
        .join(Application.job)
        .filter(Application.job.created_by == current_user.id)
        .group_by(Application.status)
        .all()
    ) if current_user.role.name == "recruiter" else (
        db.query(Application.status, func.count(Application.id))
        .group_by(Application.status)
        .all()
    )
    return {
        "total_applications": total_applications,
        "by_status": {status: count for status, count in by_status},
    }

