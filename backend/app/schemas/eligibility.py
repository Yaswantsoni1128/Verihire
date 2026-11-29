"""Pydantic schemas for eligibility evaluation and application workflow."""

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, field_validator


class EligibilityRuleResultOut(BaseModel):
    id: int
    rule_id: str
    rule_type: Optional[str] = None
    field: Optional[str] = None
    operator: Optional[str] = None
    evaluated_value: Optional[str] = None
    required_value: Optional[str] = None
    outcome: str  # passed / failed
    reason: Optional[str] = None
    created_at: str

    class Config:
        from_attributes = True

    @field_validator("created_at", mode="before")
    @classmethod
    def _dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v


class EligibilityEvaluationOut(BaseModel):
    id: int
    application_id: int
    job_id: int
    rules_version: Optional[str] = None
    overall_result: str  # passed / failed / needs_review
    evaluated_at: str
    rule_results: list[EligibilityRuleResultOut] = []

    class Config:
        from_attributes = True

    @field_validator("evaluated_at", mode="before")
    @classmethod
    def _dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v


class ApplicationStatusHistoryOut(BaseModel):
    id: int
    application_id: int
    from_status: Optional[str] = None
    to_status: str
    actor_type: Optional[str] = None
    actor_id: Optional[int] = None
    reason: Optional[str] = None
    created_at: str

    class Config:
        from_attributes = True

    @field_validator("created_at", mode="before")
    @classmethod
    def _dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v


class ReviewTaskOut(BaseModel):
    id: int
    application_id: int
    task_type: str
    status: str  # open / resolved / escalated
    assigned_to: Optional[int] = None
    priority: str
    created_at: str
    resolved_at: Optional[str] = None

    class Config:
        from_attributes = True

    @field_validator("created_at", "resolved_at", mode="before")
    @classmethod
    def _dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v


class ReviewDecisionCreate(BaseModel):
    decision: str  # approve / reject / request_information / escalate
    reason: Optional[str] = None


class ReviewDecisionOut(BaseModel):
    id: int
    review_task_id: Optional[int] = None
    application_id: int
    reviewer_id: int
    decision: str
    reason: Optional[str] = None
    created_at: str

    class Config:
        from_attributes = True

    @field_validator("created_at", mode="before")
    @classmethod
    def _dt(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v


class ApplicationTransition(BaseModel):
    to_status: str
    reason: Optional[str] = None
    actor_id: Optional[int] = None
    actor_type: Optional[str] = None
