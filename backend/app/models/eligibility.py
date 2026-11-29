"""Eligibility evaluation and rule-result models."""

from sqlalchemy import DateTime, ForeignKey, Integer, Numeric, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import BaseModel


class EligibilityEvaluation(BaseModel):
    """The result of evaluating an application against a job's eligibility rules.

    A snapshot of the rules version used is stored so a later change to job
    requirements does not silently rewrite a historical decision.
    """

    __tablename__ = "eligibility_evaluations"

    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id"), nullable=False, index=True
    )
    job_id: Mapped[int] = mapped_column(
        ForeignKey("jobs.id"), nullable=False, index=True
    )
    rules_version: Mapped[str | None] = mapped_column(String(100), nullable=True)
    overall_result: Mapped[str] = mapped_column(
        String(50), nullable=False, index=True
    )
    # passed / failed / needs_review
    evaluated_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    # Relationships
    rule_results: Mapped[list["EligibilityRuleResult"]] = relationship(
        back_populates="evaluation", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<EligibilityEvaluation(id={self.id}, application_id={self.application_id}, overall_result={self.overall_result})>"


class EligibilityRuleResult(BaseModel):
    """The outcome of a single eligibility rule for an application."""

    __tablename__ = "eligibility_rule_results"

    evaluation_id: Mapped[int] = mapped_column(
        ForeignKey("eligibility_evaluations.id"), nullable=False, index=True
    )
    rule_id: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    rule_type: Mapped[str | None] = mapped_column(String(50), nullable=True)
    field: Mapped[str | None] = mapped_column(String(100), nullable=True)
    operator: Mapped[str | None] = mapped_column(String(50), nullable=True)
    evaluated_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    required_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    outcome: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    # passed / failed
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Relationships
    evaluation: Mapped["EligibilityEvaluation"] = relationship(
        back_populates="rule_results"
    )

    def __repr__(self) -> str:
        return f"<EligibilityRuleResult(id={self.id}, rule_id={self.rule_id}, outcome={self.outcome})>"
