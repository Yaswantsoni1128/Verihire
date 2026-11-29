"""Pydantic schemas for authentication requests and responses."""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


class UserRole(str):
    CANDIDATE = "candidate"
    RECRUITER = "recruiter"
    REVIEWER = "reviewer"
    ADMIN = "admin"


class UserCreate(BaseModel):
    """Request to register a new user account."""
    email: EmailStr = Field(..., description="User's email address")
    password: str = Field(..., min_length=8, description="Password (min 8 characters)")
    full_name: Optional[str] = Field(None, max_length=255, description="Full name")
    role: str = Field(UserRole.CANDIDATE, description="Role to assign (default candidate)")


class RegisterOut(BaseModel):
    """Account created by registration, plus whether the verification mail left the server."""
    id: int
    email: str
    full_name: Optional[str] = None
    role: str
    is_active: bool
    is_verified: bool
    created_at: str
    verification_email_sent: bool = False


class UserOut(BaseModel):
    """Public user representation (no credentials)."""
    id: int
    email: str
    full_name: Optional[str] = None
    role: str
    is_active: bool
    is_verified: bool
    created_at: str

    @field_validator("role", mode="before")
    @classmethod
    def _extract_role_name(cls, v):
        if hasattr(v, "name"):
            return v.name
        return v

    @field_validator("created_at", mode="before")
    @classmethod
    def _serialize_created_at(cls, v):
        if isinstance(v, datetime):
            return v.isoformat()
        return v

    class Config:
        from_attributes = True


class Token(BaseModel):
    """Token pair returned on login / refresh."""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirm(BaseModel):
    token: str
    new_password: str = Field(..., min_length=8)


class VerifyEmailResponse(BaseModel):
    message: str


class MessageResponse(BaseModel):
    message: str
