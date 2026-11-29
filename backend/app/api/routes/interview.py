"""API routes for interview scheduling."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.application import Application
from app.models.interview import Interview
from app.models.user import User
from app.repositories.application import ApplicationRepository
from app.schemas.interview import (
    InterviewCreate,
    InterviewOut,
    InterviewUpdate,
)
from app.services.application_workflow import ApplicationWorkflowService
from app.services.notification import NotificationService

router = APIRouter(prefix="/interviews", tags=["interviews"])


def _get_workflow_service(db: Session = Depends(get_db)) -> ApplicationWorkflowService:
    return ApplicationWorkflowService(db)


def _get_notification_service(db: Session = Depends(get_db)) -> NotificationService:
    return NotificationService(db)


@router.post("/", response_model=InterviewOut, status_code=status.HTTP_201_CREATED)
def create_interview(
    payload: InterviewCreate,
    workflow: ApplicationWorkflowService = Depends(_get_workflow_service),
    notification: NotificationService = Depends(_get_notification_service),
    current_user: User = Depends(get_current_user),
):
    """Invite an eligible candidate to interview.

    Transitions the application to INTERVIEW_INVITED and notifies the candidate.
    Recruiter/admin only.
    """
    app_repo = ApplicationRepository(workflow.db)
    application = app_repo.get(payload.application_id)
    if not application:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )
    if (
        current_user.role.name in ("recruiter", "admin")
        and application.job.created_by != current_user.id
        and current_user.role.name != "admin"
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to interview for this application",
        )

    try:
        workflow.transition(
            application,
            to_status="INTERVIEW_INVITED",
            actor_type=current_user.role.name,
            actor_id=current_user.id,
            reason="Interview invited",
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )

    interview = Interview(
        application_id=payload.application_id,
        interviewer_id=payload.interviewer_id,
        mode=payload.mode,
        scheduled_at=payload.scheduled_at,
        duration_minutes=payload.duration_minutes,
        location_or_link=payload.location_or_link,
        status=payload.status or "invited",
    )
    workflow.db.add(interview)
    workflow.db.commit()
    workflow.db.refresh(interview)

    notification.create_notification(
        user_id=application.candidate_id,
        type="interview_invited",
        title="Interview invitation",
        body="You have been invited to interview. Check your application for details.",
        application_id=application.id,
        channel="both",
    )
    return interview


@router.get("/", response_model=list[InterviewOut])
def list_interviews(
    skip: int = 0,
    limit: int = 50,
    application_id: Optional[int] = None,
    status: Optional[str] = None,
    workflow: ApplicationWorkflowService = Depends(_get_workflow_service),
    current_user: User = Depends(get_current_user),
):
    """List interviews."""
    query = workflow.db.query(Interview)
    if application_id is not None:
        query = query.filter(Interview.application_id == application_id)
    if status:
        query = query.filter(Interview.status == status)
    return query.order_by(Interview.created_at.desc()).offset(skip).limit(limit).all()


@router.get("/{interview_id}", response_model=InterviewOut)
def get_interview(
    interview_id: int,
    workflow: ApplicationWorkflowService = Depends(_get_workflow_service),
    current_user: User = Depends(get_current_user),
):
    """Get an interview by ID."""
    interview = (
        workflow.db.query(Interview)
        .filter(Interview.id == interview_id)
        .first()
    )
    if not interview:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Interview not found",
        )
    return interview


@router.patch("/{interview_id}", response_model=InterviewOut)
def update_interview(
    interview_id: int,
    payload: InterviewUpdate,
    workflow: ApplicationWorkflowService = Depends(_get_workflow_service),
    current_user: User = Depends(get_current_user),
):
    """Update an interview (schedule, outcome, feedback)."""
    interview = (
        workflow.db.query(Interview)
        .filter(Interview.id == interview_id)
        .first()
    )
    if not interview:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Interview not found",
        )
    updates = payload.model_dump(exclude_unset=True)
    for key, value in updates.items():
        setattr(interview, key, value)
    workflow.db.add(interview)
    workflow.db.commit()
    workflow.db.refresh(interview)
    return interview
