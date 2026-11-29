"""Pydantic schemas for applications, education, experience, and research records."""

import json
from datetime import date, datetime
from typing import Any, Optional

from pydantic import BaseModel, Field, field_validator


class EducationRecordBase(BaseModel):
    level: str = Field(..., description="class_10, class_12, diploma, ug, pg, doctorate")
    board_university: Optional[str] = None
    institution: Optional[str] = None
    course_degree: Optional[str] = None
    stream_specialization: Optional[str] = None
    enrollment_roll_number: Optional[str] = None
    admission_year: Optional[int] = None
    completion_year: Optional[int] = None
    max_marks: Optional[float] = None
    marks_obtained: Optional[float] = None
    percentage: Optional[float] = None
    cgpa: Optional[float] = None
    grading_scale: Optional[str] = None
    result_status: Optional[str] = Field(None, description="completed, in_progress, awaited")
    backlog_info: Optional[str] = None
    is_completed: bool = True

    @field_validator("marks_obtained")
    @classmethod
    def _marks_not_exceed_max(cls, v, info):
        if v is not None and info.data.get("max_marks") is not None and v > info.data["max_marks"]:
            raise ValueError("Marks obtained cannot exceed maximum marks")
        return v


class EducationRecordOut(EducationRecordBase):
    id: int
    application_id: int
    created_at: str
    updated_at: str

    class Config:
        from_attributes = True

    @field_validator("created_at", "updated_at", mode="before")
    @classmethod
    def _dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v


class ExperienceRecordBase(BaseModel):
    employer: Optional[str] = None
    job_title: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    is_current: bool = False
    duration_years: Optional[float] = None


class ExperienceRecordOut(ExperienceRecordBase):
    id: int
    application_id: int
    supporting_document_id: Optional[int] = None
    created_at: str
    updated_at: str

    class Config:
        from_attributes = True

    @field_validator("created_at", "updated_at", mode="before")
    @classmethod
    def _dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v


class ResearchPublicationBase(BaseModel):
    title: Optional[str] = None
    authors: Optional[str] = None
    venue: Optional[str] = None
    publication_date: Optional[date] = None
    doi: Optional[str] = None
    publication_url: Optional[str] = None


class ResearchPublicationOut(ResearchPublicationBase):
    id: int
    application_id: int
    supporting_document_id: Optional[int] = None
    created_at: str
    updated_at: str

    class Config:
        from_attributes = True

    @field_validator("created_at", "updated_at", mode="before")
    @classmethod
    def _dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v


class ApplicationBase(BaseModel):
    job_id: int
    application_data: Optional[dict[str, Any]] = None


class ApplicationCreate(ApplicationBase):
    education_records: list[EducationRecordBase] = Field(default_factory=list)
    experience_records: list[ExperienceRecordBase] = Field(default_factory=list)
    research_publications: list[ResearchPublicationBase] = Field(default_factory=list)


class ApplicationUpdate(BaseModel):
    application_data: Optional[dict[str, Any]] = None
    status: Optional[str] = None


class ApplicationOut(ApplicationBase):
    id: int
    candidate_id: int
    status: str
    submitted_at: Optional[str] = None
    current_round: int
    created_at: str
    updated_at: str
    education_records: list[EducationRecordOut] = []
    experience_records: list[ExperienceRecordOut] = []
    research_publications: list[ResearchPublicationOut] = []

    @field_validator("application_data", mode="before")
    @classmethod
    def _parse_application_data(cls, v):
        if isinstance(v, str):
            return json.loads(v) if v else None
        return v

    @field_validator("created_at", "updated_at", "submitted_at", mode="before")
    @classmethod
    def _dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v

    class Config:
        from_attributes = True


class DocumentOut(BaseModel):
    id: int
    file_name: str
    storage_name: str
    file_type: str
    file_size: int
    category: Optional[str] = None
    version: int
    status: str
    application_id: Optional[int] = None
    created_at: str

    class Config:
        from_attributes = True

    @field_validator("created_at", mode="before")
    @classmethod
    def _dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v
