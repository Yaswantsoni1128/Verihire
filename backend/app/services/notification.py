"""Notification service: in-app notifications plus optional email delivery."""

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.notification import Notification, NotificationAttempt
from app.models.user import User
from app.services.email import email_service


class NotificationService:
    """Service responsible for creating and delivering notifications.

    Delivery is reliable: a NotificationAttempt is recorded for every attempt,
    and application decisions are never blocked by email-provider failures.
    When SMTP credentials are not configured, tokens/links are written to the
    application log (dev mode) instead of being sent.
    """

    def __init__(self, db: Session | None = None) -> None:
        self._owns_session = db is None
        self.db = db if db is not None else SessionLocal()

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        if self._owns_session:
            self.db.close()

    # ------------------------------------------------------------------
    # Creation / delivery
    # ------------------------------------------------------------------
    def create_notification(
        self,
        user_id: int,
        type: str,
        title: str,
        body: str,
        application_id: Optional[int] = None,
        channel: str = "in_app",
        send_email: bool = True,
    ) -> Notification:
        """Create a notification and record a delivery attempt."""
        notification = Notification(
            user_id=user_id,
            application_id=application_id,
            type=type,
            title=title,
            body=body,
            channel=channel,
        )
        self.db.add(notification)
        self.db.commit()
        self.db.refresh(notification)

        attempt = NotificationAttempt(
            notification_id=notification.id,
            channel=channel,
            status="queued",
            attempt_number=1,
        )
        self.db.add(attempt)
        self.db.commit()

        # Deliver email if requested and channel allows.
        if send_email and channel in ("email", "both"):
            self._deliver_email(notification, attempt)

        return notification

    def _deliver_email(self, notification: Notification, attempt: NotificationAttempt) -> None:
        """Attempt email delivery; failures are recorded but never block the
        application decision."""
        from app.models.user import User

        user = self.db.query(User).filter(User.id == notification.user_id).first()
        if not user or not user.email:
            attempt.status = "failed"
            attempt.error_message = "User has no email address"
            self.db.add(attempt)
            self.db.commit()
            return

        ok = email_service.send_plain_email(
            user.email, notification.title, notification.body
        )
        attempt.status = "sent" if ok else "failed"
        if not ok:
            attempt.error_message = "Email provider delivery failed (dev mode logs token)"
        attempt.attempt_number = 1
        self.db.add(attempt)
        self.db.commit()
        notification.sent_at = datetime.now(timezone.utc).replace(tzinfo=None)
        self.db.add(notification)
        self.db.commit()

    # ------------------------------------------------------------------
    # Queries
    # ------------------------------------------------------------------
    def list_for_user(
        self,
        user_id: int,
        skip: int = 0,
        limit: int = 50,
        unread_only: bool = False,
    ) -> list[Notification]:
        query = self.db.query(Notification).filter(Notification.user_id == user_id)
        if unread_only:
            query = query.filter(Notification.read == False)  # noqa: E712
        return (
            query.order_by(Notification.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    def mark_read(self, notification_id: int, user_id: int, read: bool) -> Optional[Notification]:
        """Mark a notification read/unread (owner only)."""
        notification = (
            self.db.query(Notification)
            .filter(Notification.id == notification_id, Notification.user_id == user_id)
            .first()
        )
        if not notification:
            return None
        notification.read = read
        self.db.add(notification)
        self.db.commit()
        self.db.refresh(notification)
        return notification

    def unread_count(self, user_id: int) -> int:
        return (
            self.db.query(Notification)
            .filter(Notification.user_id == user_id, Notification.read == False)  # noqa: E712
            .count()
        )
