"""Pydantic schemas for interviews."""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, field_validator


class InterviewBase(BaseModel):
    mode: str = "video"
    scheduled_at: Optional[datetime] = None
    duration_minutes: int = 30
    location_or_link: Optional[str] = None
    status: Optional[str] = "invited"
    feedback: Optional[str] = None
    outcome: Optional[str] = None


class InterviewCreate(InterviewBase):
    application_id: int
    interviewer_id: int


class InterviewUpdate(BaseModel):
    mode: Optional[str] = None
    scheduled_at: Optional[datetime] = None
    duration_minutes: Optional[int] = None
    location_or_link: Optional[str] = None
    status: Optional[str] = None
    feedback: Optional[str] = None
    outcome: Optional[str] = None


class InterviewOut(InterviewBase):
    id: int
    application_id: int
    interviewer_id: int
    created_at: str
    updated_at: str

    class Config:
        from_attributes = True

    @field_validator("created_at", "updated_at", "scheduled_at", mode="before")
    @classmethod
    def _dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v
