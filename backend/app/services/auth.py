"""Authentication business logic service."""

import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_token_subject,
    hash_password,
    verify_password,
)
from app.models.user import Role, User
from app.repositories.user import UserRepository
from app.services.email import email_service


def _now_utc() -> datetime:
    """Current UTC time as a naive datetime (SQLite stores naive datetimes)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class AuthService:
    """Service responsible for authentication and account-management workflows."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.user_repo = UserRepository(db)

    # ------------------------------------------------------------------
    # Registration
    # ------------------------------------------------------------------
    def register(
        self,
        email: str,
        password: str,
        full_name: Optional[str],
        role_name: str = "candidate",
    ) -> User:
        """Register a new user account.

        Returns the created user and issues an email verification token.
        """
        if self.user_repo.get_by_email(email):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An account with this email already exists",
            )

        role = self._get_role(role_name)
        token = secrets.token_urlsafe(32)
        expires_at = _now_utc() + timedelta(hours=24)

        user = self.user_repo.create(
            email=email,
            password_hash=hash_password(password),
            full_name=full_name,
            role_id=role.id,
            is_active=True,
            is_verified=False,
        )
        self.user_repo.set_verification_token(user, token, expires_at)
        self.db.commit()

        self.last_verification_email_sent = email_service.send_verification_email(
            user.email, token
        )

        return user

    # ------------------------------------------------------------------
    # Login / tokens
    # ------------------------------------------------------------------
    def authenticate(self, email: str, password: str) -> User:
        """Verify credentials and return the user, or raise on failure."""
        user = self.user_repo.get_by_email(email)
        if not user or not verify_password(password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is deactivated. Contact support.",
            )
        return user

    def issue_tokens(self, user: User) -> dict[str, str]:
        """Issue an access + refresh token pair for an authenticated user."""
        access_token = create_access_token(subject=user.id, extra_claims={"role": user.role.name})
        refresh_token = create_refresh_token(subject=user.id)
        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "bearer",
        }

    def refresh_access_token(self, refresh_token: str) -> dict[str, str]:
        """Issue a new access token from a valid, non-revoked refresh token."""
        from app.models.revoked_token import RevokedToken

        payload = decode_token(refresh_token)
        if payload.get("type") != "refresh":
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token type",
            )
        jti = payload.get("jti")
        if jti:
            revoked = (
                self.db.query(RevokedToken)
                .filter(RevokedToken.jti == jti)
                .first()
            )
            if revoked:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Refresh token has been revoked",
                )

        user_id = get_token_subject(payload)
        user = self.user_repo.get(int(user_id)) if user_id else None
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found or inactive",
            )

        access_token = create_access_token(subject=user.id, extra_claims={"role": user.role.name})
        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "bearer",
        }

    def revoke_token(self, refresh_token: str) -> None:
        """Revoke a refresh token (logout)."""
        from app.models.revoked_token import RevokedToken

        payload = decode_token(refresh_token)
        jti = payload.get("jti")
        exp = payload.get("exp")
        if not jti or not exp:
            return
        expires_at = datetime.fromtimestamp(exp, tz=timezone.utc).replace(tzinfo=None)
        existing = self.db.query(RevokedToken).filter(RevokedToken.jti == jti).first()
        if not existing:
            self.db.add(RevokedToken(jti=jti, expires_at=expires_at))
            self.db.commit()

    # ------------------------------------------------------------------
    # Email verification
    # ------------------------------------------------------------------
    def verify_email(self, token: str) -> User:
        """Verify a user's email using a verification token."""
        user = self.user_repo.get_by_verification_token(token)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired verification token",
            )
        if user.email_verification_expires and user.email_verification_expires < _now_utc():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Verification token has expired",
            )
        self.user_repo.clear_verification_token(user)
        self.db.commit()
        return user

    # ------------------------------------------------------------------
    # Password reset
    # ------------------------------------------------------------------
    def request_password_reset(self, email: str) -> bool:
        """Issue a password reset token for an existing account."""
        user = self.user_repo.get_by_email(email)
        if not user:
            # Do not reveal whether an account exists.
            return False
        token = secrets.token_urlsafe(32)
        expires_at = _now_utc() + timedelta(hours=1)
        self.user_repo.set_reset_token(user, token, expires_at)
        self.db.commit()
        return email_service.send_password_reset_email(user.email, token)

    def confirm_password_reset(self, token: str, new_password: str) -> User:
        """Reset a user's password using a valid reset token."""
        user = self.user_repo.get_by_reset_token(token)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired reset token",
            )
        if user.password_reset_expires and user.password_reset_expires < _now_utc():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Reset token has expired",
            )
        user.password_hash = hash_password(new_password)
        self.user_repo.clear_reset_token(user)
        self.db.commit()
        return user

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------
    def resend_verification(self, user: User) -> bool:
        """Issue a fresh verification link and send it to the account email."""
        if user.is_verified:
            return True
        token = secrets.token_urlsafe(32)
        expires_at = _now_utc() + timedelta(hours=24)
        self.user_repo.set_verification_token(user, token, expires_at)
        self.db.commit()
        return email_service.send_verification_email(user.email, token)

    def _get_role(self, role_name: str) -> Role:
        aliases = {
            "candidate": "candidate",
            "job seeker": "candidate",
            "jobseeker": "candidate",
            "recruiter": "recruiter",
            "employer": "recruiter",
            "reviewer": "reviewer",
            "admin": "admin",
            "administrator": "admin",
        }
        normalized = aliases.get((role_name or "candidate").strip().lower(), (role_name or "candidate").strip().lower())
        role = (
            self.db.query(Role).filter(Role.name == normalized).first()
        )
        if not role:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Role '{role_name}' is not configured",
            )
        return role
