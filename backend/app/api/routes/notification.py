"""API routes for in-app notifications."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.notification import Notification, NotificationAttempt
from app.models.user import User
from app.repositories.application import ApplicationRepository
from app.schemas.notification import (
    MarkRead,
    NotificationAttemptOut,
    NotificationOut,
)
from app.services.notification import NotificationService

router = APIRouter(prefix="/notifications", tags=["notifications"])


def _get_notification_service(db: Session = Depends(get_db)) -> NotificationService:
    return NotificationService(db)


@router.get("/", response_model=list[NotificationOut])
def list_notifications(
    skip: int = 0,
    limit: int = 50,
    unread_only: bool = False,
    service: NotificationService = Depends(_get_notification_service),
    current_user: User = Depends(get_current_user),
):
    """List the authenticated user's notifications."""
    return service.list_for_user(
        user_id=current_user.id,
        skip=skip,
        limit=limit,
        unread_only=unread_only,
    )


@router.get("/unread-count")
def unread_count(
    service: NotificationService = Depends(_get_notification_service),
    current_user: User = Depends(get_current_user),
):
    """Return the number of unread notifications for the current user."""
    return {"unread_count": service.unread_count(current_user.id)}


@router.patch("/{notification_id}/read", response_model=NotificationOut)
def mark_read(
    notification_id: int,
    payload: MarkRead,
    service: NotificationService = Depends(_get_notification_service),
    current_user: User = Depends(get_current_user),
):
    """Mark a notification as read or unread (owner only)."""
    notification = service.mark_read(
        notification_id=notification_id, user_id=current_user.id, read=payload.read
    )
    if not notification:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found",
        )
    return notification


@router.get("/{notification_id}/attempts", response_model=list[NotificationAttemptOut])
def notification_attempts(
    notification_id: int,
    service: NotificationService = Depends(_get_notification_service),
    current_user: User = Depends(get_current_user),
):
    """List delivery attempts for a notification (owner only, for debugging)."""
    notification = (
        service.db.query(Notification)
        .filter(
            Notification.id == notification_id,
            Notification.user_id == current_user.id,
        )
        .first()
    )
    if not notification:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found",
        )
    return (
        service.db.query(NotificationAttempt)
        .filter(NotificationAttempt.notification_id == notification_id)
        .order_by(NotificationAttempt.created_at.asc())
        .all()
    )
