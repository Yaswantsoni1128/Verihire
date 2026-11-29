"""Pydantic schemas for job postings and eligibility rules."""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field, field_validator


class JobEligibilityRuleBase(BaseModel):
    rule_id: str = Field(..., description="Stable rule identifier (e.g. min_percentage)")
    rule_type: str = Field(..., description="Rule category (education, marks, year, documents, experience)")
    field: Optional[str] = Field(None, description="Form/document field the rule evaluates")
    operator: Optional[str] = Field(None, description="Comparison operator (gte, lte, eq, contains, required)")
    required_value: Optional[str] = Field(None, description="Required value as text")
    is_required: bool = Field(True, description="Whether failing this rule blocks the application")
    description: Optional[str] = Field(None, description="Human-readable rule description")


class JobEligibilityRuleOut(JobEligibilityRuleBase):
    id: int
    job_id: int
    created_at: str
    updated_at: str

    class Config:
        from_attributes = True

    @field_validator("created_at", "updated_at", mode="before")
    @classmethod
    def _serialize_dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v


class JobBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    organization: Optional[str] = Field(None, max_length=255)
    description: Optional[str] = None
    responsibilities: Optional[str] = None
    required_qualifications: Optional[str] = None
    required_documents: Optional[str] = Field(
        None, description="JSON list of required document categories"
    )
    application_instructions: Optional[str] = None
    min_education_level: Optional[str] = None
    max_education_level: Optional[str] = None
    min_graduation_year: Optional[int] = None
    max_graduation_year: Optional[int] = None
    min_marks_percentage: Optional[float] = None
    min_cgpa: Optional[float] = None
    backlog_allowed: bool = False
    min_experience_years: Optional[float] = None
    application_open_date: Optional[datetime] = None
    application_deadline: Optional[datetime] = None
    recruitment_rounds: int = Field(1, ge=1)
    status: str = Field("draft", description="draft | published | closed | archived")


class JobCreate(JobBase):
    eligibility_rules: list[JobEligibilityRuleBase] = Field(default_factory=list)


class JobUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    organization: Optional[str] = None
    description: Optional[str] = None
    responsibilities: Optional[str] = None
    required_qualifications: Optional[str] = None
    required_documents: Optional[str] = None
    application_instructions: Optional[str] = None
    min_education_level: Optional[str] = None
    max_education_level: Optional[str] = None
    min_graduation_year: Optional[int] = None
    max_graduation_year: Optional[int] = None
    min_marks_percentage: Optional[float] = None
    min_cgpa: Optional[float] = None
    backlog_allowed: Optional[bool] = None
    min_experience_years: Optional[float] = None
    application_open_date: Optional[datetime] = None
    application_deadline: Optional[datetime] = None
    recruitment_rounds: Optional[int] = Field(None, ge=1)
    status: Optional[str] = None
    eligibility_rules: Optional[list[JobEligibilityRuleBase]] = None


class JobOut(JobBase):
    id: int
    created_by: int
    created_at: str
    updated_at: str
    eligibility_rules: list[JobEligibilityRuleOut] = []

    class Config:
        from_attributes = True

    @field_validator(
        "created_at",
        "updated_at",
        "application_open_date",
        "application_deadline",
        mode="before",
    )
    @classmethod
    def _serialize_dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v
