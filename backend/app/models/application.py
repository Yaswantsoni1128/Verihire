"""Application, education, experience, and research publication models."""

from datetime import date, datetime
from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import BaseModel


class Application(BaseModel):
    """A candidate's application to a job, with its lifecycle state."""

    __tablename__ = "applications"

    candidate_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"), nullable=False, index=True
    )
    job_id: Mapped[int] = mapped_column(
        ForeignKey("jobs.id"), nullable=False, index=True
    )
    # Structured form data (personal, education, experience, research, answers)
    application_data: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(
        String(50), nullable=False, default="DRAFT", index=True
    )
    submitted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    current_round: Mapped[int] = mapped_column(Integer, nullable=False, default=1)

    # Relationships
    job: Mapped["Job"] = relationship()
    documents: Mapped[list["Document"]] = relationship(
        back_populates="application", cascade="all, delete-orphan"
    )
    education_records: Mapped[list["EducationRecord"]] = relationship(
        back_populates="application", cascade="all, delete-orphan"
    )
    experience_records: Mapped[list["ExperienceRecord"]] = relationship(
        back_populates="application", cascade="all, delete-orphan"
    )
    research_publications: Mapped[list["ResearchPublication"]] = relationship(
        back_populates="application", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<Application(id={self.id}, candidate_id={self.candidate_id}, job_id={self.job_id}, status={self.status})>"


class EducationRecord(BaseModel):
    """A single educational qualification within an application."""

    __tablename__ = "education_records"

    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id"), nullable=False, index=True
    )
    level: Mapped[str] = mapped_column(String(50), nullable=False)  # class_10, class_12, diploma, ug, pg, doctorate
    board_university: Mapped[str | None] = mapped_column(String(255), nullable=True)
    institution: Mapped[str | None] = mapped_column(String(255), nullable=True)
    course_degree: Mapped[str | None] = mapped_column(String(255), nullable=True)
    stream_specialization: Mapped[str | None] = mapped_column(String(255), nullable=True)
    enrollment_roll_number: Mapped[str | None] = mapped_column(String(100), nullable=True)
    admission_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    completion_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    max_marks: Mapped[float | None] = mapped_column(Numeric(10, 2), nullable=True)
    marks_obtained: Mapped[float | None] = mapped_column(Numeric(10, 2), nullable=True)
    percentage: Mapped[float | None] = mapped_column(Numeric(5, 2), nullable=True)
    cgpa: Mapped[float | None] = mapped_column(Numeric(4, 2), nullable=True)
    grading_scale: Mapped[str | None] = mapped_column(String(50), nullable=True)
    result_status: Mapped[str | None] = mapped_column(String(50), nullable=True)  # completed, in_progress, awaited
    backlog_info: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_completed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    application: Mapped["Application"] = relationship(back_populates="education_records")

    def __repr__(self) -> str:
        return f"<EducationRecord(id={self.id}, level={self.level}, application_id={self.application_id})>"


class ExperienceRecord(BaseModel):
    """A single work-experience record within an application."""

    __tablename__ = "experience_records"

    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id"), nullable=False, index=True
    )
    employer: Mapped[str | None] = mapped_column(String(255), nullable=True)
    job_title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    start_date: Mapped[date | None] = mapped_column(nullable=True)
    end_date: Mapped[date | None] = mapped_column(nullable=True)
    is_current: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    duration_years: Mapped[float | None] = mapped_column(Numeric(5, 2), nullable=True)
    supporting_document_id: Mapped[int | None] = mapped_column(
        ForeignKey("documents.id"), nullable=True
    )

    application: Mapped["Application"] = relationship(
        back_populates="experience_records"
    )
    supporting_document: Mapped["Document | None"] = relationship()

    def __repr__(self) -> str:
        return f"<ExperienceRecord(id={self.id}, employer={self.employer}, application_id={self.application_id})>"


class ResearchPublication(BaseModel):
    """A single research/publication record within an application."""

    __tablename__ = "research_publications"

    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id"), nullable=False, index=True
    )
    title: Mapped[str | None] = mapped_column(String(500), nullable=True)
    authors: Mapped[str | None] = mapped_column(Text, nullable=True)
    venue: Mapped[str | None] = mapped_column(String(255), nullable=True)
    publication_date: Mapped[date | None] = mapped_column(nullable=True)
    doi: Mapped[str | None] = mapped_column(String(255), nullable=True)
    publication_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    supporting_document_id: Mapped[int | None] = mapped_column(
        ForeignKey("documents.id"), nullable=True
    )

    application: Mapped["Application"] = relationship(
        back_populates="research_publications"
    )
    supporting_document: Mapped["Document | None"] = relationship()

    def __repr__(self) -> str:
        return f"<ResearchPublication(id={self.id}, title={self.title}, application_id={self.application_id})>"
