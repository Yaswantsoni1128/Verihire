"""API routes for authentication and account management."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_role
from app.core.config import settings
from app.core.database import get_db
from app.models.user import Role, User
from app.repositories.user import UserRepository
from app.schemas.auth import (
    LoginRequest,
    MessageResponse,
    PasswordResetConfirm,
    PasswordResetRequest,
    RefreshRequest,
    Token,
    RegisterOut,
    UserCreate,
    UserOut,
    VerifyEmailResponse,
)
from app.services.auth import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


def _get_auth_service(db: Session = Depends(get_db)) -> AuthService:
    return AuthService(db)


@router.post("/register", response_model=RegisterOut, status_code=status.HTTP_201_CREATED)
def register(
    payload: UserCreate,
    db: Session = Depends(get_db),
):
    """Register a new user account. Defaults to the candidate role."""
    service = AuthService(db)
    try:
        user = service.register(
            email=payload.email,
            password=payload.password,
            full_name=payload.full_name,
            role_name=payload.role,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )
    account = UserOut.model_validate(user)
    return RegisterOut(
        **account.model_dump(),
        verification_email_sent=bool(getattr(service, "last_verification_email_sent", False)),
    )


@router.post("/login", response_model=Token)
def login(
    payload: LoginRequest,
    db: Session = Depends(get_db),
):
    """Authenticate a user and issue access + refresh tokens."""
    service = AuthService(db)
    user = service.authenticate(payload.email, payload.password)
    return service.issue_tokens(user)


@router.post("/refresh", response_model=Token)
def refresh(
    payload: RefreshRequest,
    db: Session = Depends(get_db),
):
    """Issue a new access token from a valid refresh token."""
    service = AuthService(db)
    return service.refresh_access_token(payload.refresh_token)


@router.post("/logout", response_model=MessageResponse)
def logout(
    refresh_token: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Revoke the supplied refresh token (logout)."""
    service = AuthService(db)
    service.revoke_token(refresh_token)
    return MessageResponse(message="Logged out successfully")


@router.get("/verify-email", response_model=VerifyEmailResponse)
def verify_email(
    token: str,
    db: Session = Depends(get_db),
):
    """Verify a user's email address using the verification token."""
    service = AuthService(db)
    service.verify_email(token)
    return VerifyEmailResponse(message="Email verified successfully")


@router.post("/password-reset/request", response_model=MessageResponse)
def request_password_reset(
    payload: PasswordResetRequest,
    db: Session = Depends(get_db),
):
    """Request a password reset. Does not reveal whether the email exists."""
    service = AuthService(db)
    if settings._is_dev_email_mode:
        return MessageResponse(
            message="Email delivery is not configured. Add MAIL_SMTP_HOST, MAIL_SMTP_USER, and MAIL_SMTP_PASS, then request the reset again."
        )
    service.request_password_reset(payload.email)
    return MessageResponse(
        message="If an account exists, a reset link has been sent to your email."
    )


@router.post("/password-reset/confirm", response_model=MessageResponse)
def confirm_password_reset(
    payload: PasswordResetConfirm,
    db: Session = Depends(get_db),
):
    """Reset a password using a valid reset token."""
    service = AuthService(db)
    service.confirm_password_reset(payload.token, payload.new_password)
    return MessageResponse(message="Password reset successfully")


@router.post("/resend-verification", response_model=MessageResponse)
def resend_verification(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Send a new verification link to the signed-in account."""
    if settings._is_dev_email_mode:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Email delivery is not configured. Add MAIL_SMTP_HOST, MAIL_SMTP_USER, and MAIL_SMTP_PASS.",
        )
    service = AuthService(db)
    sent = service.resend_verification(current_user)
    if current_user.is_verified:
        return MessageResponse(message="This email is already verified.")
    if not sent:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The verification email could not be sent. Try again in a few minutes.",
        )
    return MessageResponse(message="Verification email sent.")


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    """Return the currently authenticated user's profile."""
    return current_user


@router.get("/users", response_model=list[UserOut])
def list_users(
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin"])),
):
    """List users (admin only)."""
    repo = UserRepository(db)
    return repo.list_all(skip=skip, limit=limit)
