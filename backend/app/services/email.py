"""Email notification service.

Essential mail is sent through Resend when RESEND_API_KEY is set.
SMTP is used only when Resend is not configured. Tests never call the provider.
"""

import json
import logging
import os
import smtplib
import urllib.error
import urllib.request
from email.message import EmailMessage

from app.core.config import settings

logger = logging.getLogger(__name__)


class EmailService:
    """Service responsible for sending transactional email."""

    def __init__(self) -> None:
        self.smtp_host = settings.mail_smtp_host
        self.smtp_port = settings.mail_smtp_port
        self.smtp_user = settings.mail_smtp_user
        self.smtp_pass = settings.mail_smtp_pass
        self.mail_from = settings.mail_from
        self.mail_from_name = settings.mail_from_name
        self.frontend_base_url = settings.frontend_base_url

    def _send(self, to_email: str, subject: str, body: str) -> bool:
        """Send one essential email. Tests are logged and not delivered."""
        if os.environ.get("PYTEST_CURRENT_TEST"):
            logger.warning(
                "[DEV EMAIL MODE] To: %s | Subject: %s\n%s",
                to_email,
                subject,
                body,
            )
            return False

        if settings.resend_api_key:
            return self._send_resend(to_email, subject, body)

        if settings._is_dev_email_mode:
            logger.warning(
                "[DEV EMAIL MODE] To: %s | Subject: %s\n%s",
                to_email,
                subject,
                body,
            )
            return False

        if not self.smtp_host or not self.smtp_user or not self.smtp_pass:
            logger.warning("SMTP not configured; dropping email to %s", to_email)
            return False

        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = f"{self.mail_from_name} <{self.mail_from}>"
        msg["To"] = to_email
        msg.set_content(body)

        try:
            with smtplib.SMTP(self.smtp_host, self.smtp_port, timeout=30) as server:
                server.starttls()
                server.login(self.smtp_user, self.smtp_pass)
                server.send_message(msg)
            return True
        except Exception as exc:  # noqa: BLE001 - transient provider failures must not break decisions
            logger.error("Failed to send email to %s: %s", to_email, exc)
            return False

    def _send_resend(self, to_email: str, subject: str, body: str) -> bool:
        payload = json.dumps({
            "from": settings.resend_from,
            "to": [to_email],
            "subject": subject,
            "text": body,
        }).encode()
        request = urllib.request.Request(
            "https://api.resend.com/emails",
            data=payload,
            headers={
                "Authorization": f"Bearer {settings.resend_api_key}",
                "Content-Type": "application/json",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=20) as response:
                response.read()
            logger.info("Sent email to %s: %s", to_email, subject)
            return True
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode(errors="replace")[:300]
            logger.error("Resend rejected email to %s: %s %s", to_email, exc.code, detail)
            return False
        except urllib.error.URLError as exc:
            logger.error("Resend request failed for %s: %s", to_email, exc.reason)
            return False

    def send_plain(self, to_email: str, subject: str, body: str) -> bool:
        """Send a plain-text message."""
        return self._send(to_email, subject, body)

    def send_verification_email(self, to_email: str, token: str) -> bool:
        """Send an email verification link."""
        verify_url = f"{self.frontend_base_url}/verify-email?token={token}"
        subject = "Verify your email address"
        body = (
            f"Hello,\n\n"
            f"Please verify your email address by clicking the link below:\n"
            f"{verify_url}\n\n"
            f"This link will expire shortly. If you did not request this, ignore this email.\n\n"
            f"Regards,\n{self.mail_from_name}"
        )
        return self._send(to_email, subject, body)

    def send_password_reset_email(self, to_email: str, token: str) -> bool:
        """Send a password reset link."""
        reset_url = f"{self.frontend_base_url}/reset-password?token={token}"
        subject = "Reset your password"
        body = (
            f"Hello,\n\n"
            f"You requested a password reset. Click the link below to set a new password:\n"
            f"{reset_url}\n\n"
            f"This link will expire shortly. If you did not request this, ignore this email.\n\n"
            f"Regards,\n{self.mail_from_name}"
        )
        return self._send(to_email, subject, body)

    def send_plain_email(self, to_email: str, subject: str, body: str) -> bool:
        """Send a plain-text email (used for notifications)."""
        return self._send(to_email, subject, body)


email_service = EmailService()
