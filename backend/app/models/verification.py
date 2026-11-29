"""Verification run, extracted field, and field comparison models."""

from sqlalchemy import DateTime, ForeignKey, Integer, Numeric, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import BaseModel


class VerificationRun(BaseModel):
    """A single verification processing run for an application."""

    __tablename__ = "verification_runs"

    application_id: Mapped[int] = mapped_column(
        ForeignKey("applications.id"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(
        String(50), nullable=False, default="PENDING", index=True
    )
    # PENDING, RUNNING, COMPLETED, FAILED
    overall_outcome: Mapped[str | None] = mapped_column(
        String(50), nullable=True
    )
    # passed / failed / needs_review / incomplete
    started_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[DateTime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Relationships
    extracted_fields: Mapped[list["ExtractedField"]] = relationship(
        back_populates="verification_run", cascade="all, delete-orphan"
    )
    field_comparisons: Mapped[list["FieldComparison"]] = relationship(
        back_populates="verification_run", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<VerificationRun(id={self.id}, application_id={self.application_id}, status={self.status})>"


class ExtractedField(BaseModel):
    """A structured field extracted from a document during verification."""

    __tablename__ = "extracted_fields"

    verification_run_id: Mapped[int] = mapped_column(
        ForeignKey("verification_runs.id"), nullable=False, index=True
    )
    document_id: Mapped[int | None] = mapped_column(
        ForeignKey("documents.id"), nullable=True, index=True
    )
    field_name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    extracted_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    page_reference: Mapped[str | None] = mapped_column(String(50), nullable=True)
    extraction_method: Mapped[str | None] = mapped_column(String(50), nullable=True)
    # OCR confidence (0-1) when available; null when not applicable
    confidence_score: Mapped[float | None] = mapped_column(Numeric(4, 3), nullable=True)

    # Relationships
    verification_run: Mapped["VerificationRun"] = relationship(back_populates="extracted_fields")
    document: Mapped["Document | None"] = relationship()

    def __repr__(self) -> str:
        return f"<ExtractedField(id={self.id}, field_name={self.field_name}, run_id={self.verification_run_id})>"


class FieldComparison(BaseModel):
    """Comparison between a candidate-submitted value and an extracted value."""

    __tablename__ = "field_comparisons"

    verification_run_id: Mapped[int] = mapped_column(
        ForeignKey("verification_runs.id"), nullable=False, index=True
    )
    field_name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    form_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    extracted_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    matched: Mapped[bool] = mapped_column(Integer, nullable=False, default=0)
    similarity_score: Mapped[float | None] = mapped_column(Numeric(5, 4), nullable=True)

    # Relationships
    verification_run: Mapped["VerificationRun"] = relationship(back_populates="field_comparisons")

    def __repr__(self) -> str:
        return f"<FieldComparison(id={self.id}, field_name={self.field_name}, matched={self.matched})>"
