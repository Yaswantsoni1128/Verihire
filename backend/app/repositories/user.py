"""Repository for user data access operations."""

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.models.user import User


class UserRepository:
    """Repository for User model operations."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get(self, user_id: int) -> Optional[User]:
        """Get a user by ID."""
        return self.db.query(User).filter(User.id == user_id).first()

    def get_by_email(self, email: str) -> Optional[User]:
        """Get a user by email (case-insensitive)."""
        return (
            self.db.query(User)
            .filter(User.email.ilike(email))
            .first()
        )

    def get_by_verification_token(self, token: str) -> Optional[User]:
        """Get a user by email verification token."""
        return (
            self.db.query(User)
            .filter(User.email_verification_token == token)
            .first()
        )

    def get_by_reset_token(self, token: str) -> Optional[User]:
        """Get a user by password reset token."""
        return (
            self.db.query(User)
            .filter(User.password_reset_token == token)
            .first()
        )

    def create(
        self,
        email: str,
        password_hash: str,
        full_name: Optional[str] = None,
        role_id: int = 1,
        is_active: bool = True,
        is_verified: bool = False,
    ) -> User:
        """Create a new user."""
        user = User(
            email=email.lower(),
            password_hash=password_hash,
            full_name=full_name,
            role_id=role_id,
            is_active=is_active,
            is_verified=is_verified,
        )
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return user

    def update(
        self,
        user: User,
        **fields,
    ) -> User:
        """Update fields on a user and persist."""
        for key, value in fields.items():
            setattr(user, key, value)
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return user

    def set_verification_token(
        self,
        user: User,
        token: str,
        expires_at: datetime,
    ) -> User:
        """Set the email verification token and expiry."""
        return self.update(
            user,
            email_verification_token=token,
            email_verification_expires=expires_at,
        )

    def clear_verification_token(self, user: User) -> User:
        """Clear the email verification token after successful verification."""
        return self.update(
            user,
            email_verification_token=None,
            email_verification_expires=None,
            is_verified=True,
        )

    def set_reset_token(
        self,
        user: User,
        token: str,
        expires_at: datetime,
    ) -> User:
        """Set the password reset token and expiry."""
        return self.update(
            user,
            password_reset_token=token,
            password_reset_expires=expires_at,
        )

    def clear_reset_token(self, user: User) -> User:
        """Clear the password reset token after use."""
        return self.update(
            user,
            password_reset_token=None,
            password_reset_expires=None,
        )

    def list_all(self, skip: int = 0, limit: int = 50) -> list[User]:
        """List users with pagination."""
        return (
            self.db.query(User)
            .order_by(User.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )
