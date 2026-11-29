"""API routes for eligibility evaluation and application status workflow."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.application import Application
from app.models.eligibility import EligibilityEvaluation
from app.models.user import User
from app.models.workflow import ApplicationStatusHistory, ReviewDecision
from app.repositories.application import ApplicationRepository
from app.schemas.eligibility import (
    ApplicationTransition,
    ApplicationStatusHistoryOut,
    EligibilityEvaluationOut,
    ReviewDecisionCreate,
    ReviewDecisionOut,
    ReviewTaskOut,
)
from app.services.application_workflow import ApplicationWorkflowService
from app.services.eligibility_engine import EligibilityEngineService

router = APIRouter(prefix="/applications", tags=["eligibility", "workflow"])


def _check_role(current_user: User, allowed: set[str]) -> None:
    role_obj = current_user.role
    role_name = role_obj.name if role_obj is not None else None
    if role_name not in allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions",
        )


def _get_workflow_service(db: Session = Depends(get_db)) -> ApplicationWorkflowService:
    return ApplicationWorkflowService(db)


# ------------------------------------------------------------------
# Eligibility
# ------------------------------------------------------------------

@router.post(
    "/{application_id}/eligibility", response_model=EligibilityEvaluationOut
)
def evaluate_eligibility(
    application_id: int,
    service: ApplicationWorkflowService = Depends(_get_workflow_service),
    current_user: User = Depends(get_current_user),
):
    """Evaluate an application against the job's eligibility rules.

    Deterministic and explainable: every rule outcome is stored with its
    evaluated value, required condition, and reason.
    """
    _check_role(current_user, {"recruiter", "admin"})
    app_repo = ApplicationRepository(service.db)
    application = app_repo.get(application_id)
    if not application:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )
    with EligibilityEngineService(service.db) as engine:
        evaluation = engine.evaluate_application(application)
    return evaluation


@router.get("/{application_id}/eligibility", response_model=EligibilityEvaluationOut)
def get_eligibility(
    application_id: int,
    service: ApplicationWorkflowService = Depends(_get_workflow_service),
    current_user: User = Depends(get_current_user),
):
    """Get the latest eligibility evaluation for an application."""
    app_repo = ApplicationRepository(service.db)
    application = app_repo.get(application_id)
    if not application:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )
    if (
        current_user.role.name == "candidate"
        and application.candidate_id != current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only view your own eligibility results",
        )
    evaluation = (
        service.db.query(EligibilityEvaluation)
        .filter(EligibilityEvaluation.application_id == application_id)
        .order_by(EligibilityEvaluation.created_at.desc())
        .first()
    )
    if not evaluation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No eligibility evaluation found for this application",
        )
    return evaluation


# ------------------------------------------------------------------
# Status transitions
# ------------------------------------------------------------------

@router.post("/{application_id}/transition")
def transition_status(
    application_id: int,
    payload: ApplicationTransition,
    service: ApplicationWorkflowService = Depends(_get_workflow_service),
    current_user: User = Depends(get_current_user),
):
    """Transition an application to a new status (controlled state machine)."""
    _check_role(current_user, {"recruiter", "admin"})
    app_repo = ApplicationRepository(service.db)
    application = app_repo.get(application_id)
    if not application:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )
    try:
        service.transition(
            application,
            to_status=payload.to_status,
            actor_type=payload.actor_type or current_user.role.name,
            actor_id=payload.actor_id or current_user.id,
            reason=payload.reason,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        )
    return {"status": application.status, "message": "Transition recorded"}


@router.get(
    "/{application_id}/history", response_model=list[ApplicationStatusHistoryOut]
)
def get_status_history(
    application_id: int,
    service: ApplicationWorkflowService = Depends(_get_workflow_service),
    current_user: User = Depends(get_current_user),
):
    """Get the full status transition history for an application."""
    app_repo = ApplicationRepository(service.db)
    application = app_repo.get(application_id)
    if not application:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )
    if (
        current_user.role.name == "candidate"
        and application.candidate_id != current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only view your own application history",
        )
    return (
        service.db.query(ApplicationStatusHistory)
        .filter(ApplicationStatusHistory.application_id == application_id)
        .order_by(ApplicationStatusHistory.created_at.asc())
        .all()
    )


# ------------------------------------------------------------------
# Review tasks
# ------------------------------------------------------------------

@router.get("/review-tasks", response_model=list[ReviewTaskOut])
def list_review_tasks(
    assigned_to: Optional[int] = None,
    service: ApplicationWorkflowService = Depends(_get_workflow_service),
    current_user: User = Depends(get_current_user),
):
    """List open review tasks (reviewer/recruiter/admin)."""
    _check_role(current_user, {"reviewer", "recruiter", "admin"})
    return service.list_open_review_tasks(assigned_to=assigned_to)


@router.post("/review-tasks/{task_id}/decision", response_model=ReviewDecisionOut)
def record_review_decision(
    task_id: int,
    payload: ReviewDecisionCreate,
    service: ApplicationWorkflowService = Depends(_get_workflow_service),
    current_user: User = Depends(get_current_user),
):
    """Record a reviewer decision on a review task."""
    _check_role(current_user, {"reviewer", "recruiter", "admin"})
    task = service.get_review_task(task_id)
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Review task not found",
        )
    app_repo = ApplicationRepository(service.db)
    application = app_repo.get(task.application_id)
    if not application:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )

    from app.models.workflow import ReviewDecision

    decision = ReviewDecision(
        review_task_id=task_id,
        application_id=task.application_id,
        reviewer_id=current_user.id,
        decision=payload.decision,
        reason=payload.reason,
    )
    service.db.add(decision)
    task.status = "resolved"
    service.db.add(task)
    service.db.commit()
    service.db.refresh(decision)
    return decision
