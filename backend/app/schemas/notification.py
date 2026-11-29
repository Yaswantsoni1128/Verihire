"""Pydantic schemas for notifications."""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, field_validator


class NotificationBase(BaseModel):
    type: str
    title: str
    body: str
    application_id: Optional[int] = None
    channel: str = "in_app"


class NotificationCreate(NotificationBase):
    user_id: int


class NotificationOut(NotificationBase):
    id: int
    user_id: int
    read: bool
    sent_at: Optional[str] = None
    created_at: str

    class Config:
        from_attributes = True

    @field_validator("created_at", "sent_at", mode="before")
    @classmethod
    def _dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v


class NotificationAttemptOut(BaseModel):
    id: int
    notification_id: int
    channel: str
    status: str
    error_message: Optional[str] = None
    attempt_number: int
    created_at: str

    class Config:
        from_attributes = True

    @field_validator("created_at", mode="before")
    @classmethod
    def _dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v


class MarkRead(BaseModel):
    read: bool = True
