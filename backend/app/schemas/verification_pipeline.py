"""Pydantic schemas for the verification pipeline."""

from typing import Optional

from pydantic import BaseModel, field_validator
from datetime import datetime


class ExtractedFieldOut(BaseModel):
    id: int
    field_name: str
    extracted_value: Optional[str] = None
    page_reference: Optional[str] = None
    extraction_method: Optional[str] = None
    confidence_score: Optional[float] = None
    created_at: str

    class Config:
        from_attributes = True

    @field_validator("created_at", mode="before")
    @classmethod
    def _dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v


class FieldComparisonOut(BaseModel):
    id: int
    field_name: str
    form_value: Optional[str] = None
    extracted_value: Optional[str] = None
    matched: bool
    similarity_score: Optional[float] = None
    created_at: str

    class Config:
        from_attributes = True

    @field_validator("created_at", mode="before")
    @classmethod
    def _dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v


class VerificationRunOut(BaseModel):
    id: int
    application_id: int
    status: str
    overall_outcome: Optional[str] = None
    started_at: Optional[str] = None
    completed_at: Optional[str] = None
    error_message: Optional[str] = None
    created_at: str
    extracted_fields: list[ExtractedFieldOut] = []
    field_comparisons: list[FieldComparisonOut] = []

    class Config:
        from_attributes = True

    @field_validator("created_at", "started_at", "completed_at", mode="before")
    @classmethod
    def _dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v
