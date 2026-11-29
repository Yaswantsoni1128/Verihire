"""Application status state machine and transition workflow.

Legal transitions are defined explicitly. Every transition is recorded in
application_status_history so the full application history is auditable.
"""

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.application import Application
from app.models.workflow import ApplicationStatusHistory, ReviewTask
from app.services.notification import NotificationService


# Legal application status transitions.
VALID_APPLICATION_TRANSITIONS: dict[str, set[str]] = {
    "DRAFT": {"SUBMITTED"},
    "SUBMITTED": {"PROCESSING", "WITHDRAWN"},
    "PROCESSING": {"ACTION_REQUIRED", "MANUAL_REVIEW", "ELIGIBILITY_CHECK", "WITHDRAWN"},
    "ACTION_REQUIRED": {"SUBMITTED", "WITHDRAWN"},
    "MANUAL_REVIEW": {"ELIGIBILITY_CHECK", "SCREENING_FAILED", "ACTION_REQUIRED", "WITHDRAWN"},
    "ELIGIBILITY_CHECK": {"SCREENING_PASSED", "SCREENING_FAILED", "MANUAL_REVIEW"},
    "SCREENING_PASSED": {"INTERVIEW_INVITED", "SCREENING_FAILED"},
    "SCREENING_FAILED": {"REJECTED", "MANUAL_REVIEW"},
    "INTERVIEW_INVITED": {"INTERVIEW_SCHEDULED", "REJECTED"},
    "INTERVIEW_SCHEDULED": set(),
    "REJECTED": set(),
    "WITHDRAWN": set(),
}

# Statuses that are terminal (no further transitions).
TERMINAL_STATUSES = {"REJECTED", "WITHDRAWN"}


class ApplicationWorkflowService:
    """Service responsible for controlled application status transitions."""

    def __init__(self, db: Session | None = None) -> None:
        self._owns_session = db is None
        self.db = db if db is not None else SessionLocal()
        self.notification_service = NotificationService(self.db)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        if self._owns_session:
            self.db.close()

    # ------------------------------------------------------------------
    # Transition
    # ------------------------------------------------------------------
    def transition(
        self,
        application: Application,
        to_status: str,
        actor_type: Optional[str] = None,
        actor_id: Optional[int] = None,
        reason: Optional[str] = None,
    ) -> Application:
        """Transition an application to a new status if the transition is legal."""
        from_status = application.status
        allowed = VALID_APPLICATION_TRANSITIONS.get(from_status, set())
        if to_status not in allowed:
            raise ValueError(
                f"Illegal transition from '{from_status}' to '{to_status}'"
            )

        application.status = to_status
        if to_status == "SUBMITTED" and not application.submitted_at:
            application.submitted_at = datetime.now(timezone.utc).replace(tzinfo=None)

        history = ApplicationStatusHistory(
            application_id=application.id,
            from_status=from_status,
            to_status=to_status,
            actor_type=actor_type,
            actor_id=actor_id,
            reason=reason,
        )
        self.db.add(history)
        self.db.add(application)
        self.db.commit()
        self.db.refresh(application)

        # Notify the candidate of actionable status changes.
        self._notify_on_status_change(application, to_status, reason)
        return application

    def _notify_on_status_change(
        self,
        application: Application,
        to_status: str,
        reason: Optional[str],
    ) -> None:
        """Send a notification to the candidate when the status changes."""
        type_map = {
            "SUBMITTED": "application_submitted",
            "ACTION_REQUIRED": "missing_document",
            "MANUAL_REVIEW": "manual_review",
            "ELIGIBILITY_CHECK": "application_progressed",
            "SCREENING_PASSED": "application_progressed",
            "SCREENING_FAILED": "application_rejected",
            "INTERVIEW_INVITED": "application_progressed",
            "REJECTED": "application_rejected",
            "WITHDRAWN": "application_withdrawn",
        }
        notif_type = type_map.get(to_status)
        if not notif_type:
            return
        title_map = {
            "application_submitted": "Application submitted",
            "missing_document": "Additional document required",
            "manual_review": "Application under review",
            "application_progressed": "Application progressed",
            "application_rejected": "Application decision",
            "application_withdrawn": "Application withdrawn",
        }
        try:
            self.notification_service.create_notification(
                user_id=application.candidate_id,
                type=notif_type,
                title=title_map.get(notif_type, "Application update"),
                body=reason or f"Your application status changed to {to_status}.",
                application_id=application.id,
                channel="both",
            )
        except Exception:  # noqa: BLE001 - notification failures must not block the workflow
            pass

    # ------------------------------------------------------------------
    # Post-verification advancement
    # ------------------------------------------------------------------
    def advance_after_verification(
        self,
        application: Application,
        verification_outcome: str,
        actor_type: str = "system",
        actor_id: Optional[int] = None,
    ) -> Application:
        """Advance status after document verification completes."""
        if application.status == "SUBMITTED":
            application = self.transition(
                application,
                "PROCESSING",
                actor_type=actor_type,
                actor_id=actor_id,
                reason="Document verification started",
            )
        if verification_outcome == "incomplete":
            return self.transition(
                application,
                "ACTION_REQUIRED",
                actor_type=actor_type,
                actor_id=actor_id,
                reason="Required documents missing or unreadable",
            )
        if verification_outcome == "needs_review":
            self._create_review_task(
                application.id,
                "ocr_or_mismatch_review",
                "Verification produced uncertain results requiring manual review",
                priority="high",
            )
            return self.transition(
                application,
                "MANUAL_REVIEW",
                actor_type=actor_type,
                actor_id=actor_id,
                reason="Verification flagged for manual review",
            )
        # passed
        return self.transition(
            application,
            "ELIGIBILITY_CHECK",
            actor_type=actor_type,
            actor_id=actor_id,
            reason="Document verification passed; proceeding to eligibility check",
        )

    def advance_after_eligibility(
        self,
        application: Application,
        eligibility_result: str,
        actor_type: str = "system",
        actor_id: Optional[int] = None,
    ) -> Application:
        """Advance status after eligibility evaluation completes."""
        if eligibility_result == "passed":
            return self.transition(
                application,
                "SCREENING_PASSED",
                actor_type=actor_type,
                actor_id=actor_id,
                reason="Candidate satisfies published eligibility requirements",
            )
        if eligibility_result == "needs_review":
            self._create_review_task(
                application.id,
                "eligibility_uncertain",
                "Eligibility result is uncertain; requires manual review",
                priority="normal",
            )
            return self.transition(
                application,
                "MANUAL_REVIEW",
                actor_type=actor_type,
                actor_id=actor_id,
                reason="Eligibility requires manual review",
            )
        # failed
        return self.transition(
            application,
            "SCREENING_FAILED",
            actor_type=actor_type,
            actor_id=actor_id,
            reason="Candidate does not satisfy published eligibility requirements",
        )

    # ------------------------------------------------------------------
    # Review tasks
    # ------------------------------------------------------------------
    def _create_review_task(
        self,
        application_id: int,
        task_type: str,
        reason: Optional[str] = None,
        priority: str = "normal",
        assigned_to: Optional[int] = None,
    ) -> ReviewTask:
        task = ReviewTask(
            application_id=application_id,
            task_type=task_type,
            status="open",
            priority=priority,
            assigned_to=assigned_to,
        )
        self.db.add(task)
        self.db.commit()
        self.db.refresh(task)
        return task

    def list_open_review_tasks(
        self, assigned_to: Optional[int] = None
    ) -> list[ReviewTask]:
        query = self.db.query(ReviewTask).filter(ReviewTask.status == "open")
        if assigned_to is not None:
            query = query.filter(ReviewTask.assigned_to == assigned_to)
        return query.order_by(ReviewTask.created_at.desc()).all()

    def get_review_task(self, task_id: int) -> Optional[ReviewTask]:
        return self.db.query(ReviewTask).filter(ReviewTask.id == task_id).first()
