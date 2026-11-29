"""Job posting and eligibility rule models."""

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import BaseModel


class Job(BaseModel):
    """A published job opening with configurable eligibility requirements."""

    __tablename__ = "jobs"

    title: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    organization: Mapped[str | None] = mapped_column(String(255), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    responsibilities: Mapped[str | None] = mapped_column(Text, nullable=True)
    required_qualifications: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Document categories required for this job (stored as JSON text)
    required_documents: Mapped[str | None] = mapped_column(Text, nullable=True)
    application_instructions: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Education requirements
    min_education_level: Mapped[str | None] = mapped_column(String(50), nullable=True)
    max_education_level: Mapped[str | None] = mapped_column(String(50), nullable=True)
    min_graduation_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    max_graduation_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    min_marks_percentage: Mapped[float | None] = mapped_column(nullable=True)
    min_cgpa: Mapped[float | None] = mapped_column(nullable=True)
    backlog_allowed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    min_experience_years: Mapped[float | None] = mapped_column(nullable=True)

    # Timeline
    application_open_date: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    application_deadline: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    recruitment_rounds: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    status: Mapped[str] = mapped_column(
        String(50), nullable=False, default="draft", index=True
    )

    created_by: Mapped[int] = mapped_column(
        ForeignKey("users.id"), nullable=False, index=True
    )

    # Relationships
    creator: Mapped["User"] = relationship()
    eligibility_rules: Mapped[list["JobEligibilityRule"]] = relationship(
        back_populates="job", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<Job(id={self.id}, title={self.title}, status={self.status})>"


class JobEligibilityRule(BaseModel):
    """A single deterministic eligibility rule for a job.

    Each rule is versioned via the job's rules_version snapshot so a later
    change to job requirements does not silently rewrite historical decisions.
    """

    __tablename__ = "job_eligibility_rules"

    job_id: Mapped[int] = mapped_column(
        ForeignKey("jobs.id"), nullable=False, index=True
    )
    rule_id: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    rule_type: Mapped[str] = mapped_column(String(50), nullable=False)
    field: Mapped[str | None] = mapped_column(String(100), nullable=True)
    operator: Mapped[str | None] = mapped_column(String(50), nullable=True)
    required_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Relationships
    job: Mapped["Job"] = relationship(back_populates="eligibility_rules")

    def __repr__(self) -> str:
        return f"<JobEligibilityRule(id={self.id}, job_id={self.job_id}, rule_id={self.rule_id})>"


class CandidateProfile(BaseModel):
    """Candidate personal profile linked to a user account."""

    __tablename__ = "candidate_profiles"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"), nullable=False, unique=True, index=True
    )
    phone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    date_of_birth: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    current_location: Mapped[str | None] = mapped_column(String(255), nullable=True)
    profile_id: Mapped[str | None] = mapped_column(String(100), nullable=True, unique=True, index=True)

    # Relationships
    user: Mapped["User"] = relationship()

    def __repr__(self) -> str:
        return f"<CandidateProfile(id={self.id}, user_id={self.user_id})>"
