"""Application status history, review tasks, and review decision models."""

from datetime import date
from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import BaseModel


class ApplicationStatusHistory(BaseModel):
    """Immutable record of every application status transition."""

    __tablename__ = "application_status_history"

    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id"), nullable=False, index=True
    )
    from_status: Mapped[str | None] = mapped_column(String(50), nullable=True)
    to_status: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    actor_type: Mapped[str | None] = mapped_column(String(50), nullable=True)
    # candidate / recruiter / reviewer / admin / system
    actor_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    def __repr__(self) -> str:
        return f"<ApplicationStatusHistory(id={self.id}, to_status={self.to_status})>"


class ReviewTask(BaseModel):
    """A task requiring human review (document, mismatch, eligibility, uncertain)."""

    __tablename__ = "review_tasks"

    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id"), nullable=False, index=True
    )
    task_type: Mapped[str] = mapped_column(
        String(50), nullable=False, index=True
    )
    # document_review / field_mismatch / eligibility_uncertain / ocr_failure / manual
    status: Mapped[str] = mapped_column(
        String(50), nullable=False, default="open", index=True
    )
    # open / resolved / escalated
    assigned_to: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    priority: Mapped[str] = mapped_column(String(20), nullable=False, default="normal")
    # low / normal / high
    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    resolved_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    def __repr__(self) -> str:
        return f"<ReviewTask(id={self.id}, application_id={self.application_id}, task_type={self.task_type}, status={self.status})>"


class ReviewDecision(BaseModel):
    """A reviewer's decision on a review task or application."""

    __tablename__ = "review_decisions"

    review_task_id: Mapped[int | None] = mapped_column(
        ForeignKey("review_tasks.id"), nullable=True, index=True
    )
    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id"), nullable=False, index=True
    )
    reviewer_id: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    decision: Mapped[str] = mapped_column(
        String(50), nullable=False, index=True
    )
    # approve / reject / request_information / escalate
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    def __repr__(self) -> str:
        return f"<ReviewDecision(id={self.id}, application_id={self.application_id}, decision={self.decision})>"
