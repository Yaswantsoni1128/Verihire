"""Revoked refresh tokens for logout / revocation support."""

from sqlalchemy import DateTime, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import BaseModel


class RevokedToken(BaseModel):
    """JTI of a revoked refresh token, retained until its original expiry."""

    __tablename__ = "revoked_tokens"

    jti: Mapped[str] = mapped_column(String(255), nullable=False, unique=True, index=True)
    expires_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), nullable=False)

    def __repr__(self) -> str:
        return f"<RevokedToken(jti={self.jti}, expires_at={self.expires_at})>"
