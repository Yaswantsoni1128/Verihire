"""Backend application configuration loaded from environment variables."""

import os
from functools import lru_cache

from dotenv import load_dotenv

load_dotenv()


class Settings:
    """Application settings sourced from environment variables with sensible defaults."""

    def __init__(self) -> None:
        self.app_name: str = os.getenv("APP_NAME", "VeriHire Backend")
        self.app_version: str = os.getenv("APP_VERSION", "1.0.0")
        self.host: str = os.getenv("HOST", "0.0.0.0")
        self.port: int = int(os.getenv("PORT", "8000"))
        self.debug: bool = os.getenv("DEBUG", "false").lower() == "true"

        # Tesseract OCR configuration
        self.tesseract_cmd: str | None = os.getenv("PYTESSERACT_PATH")
        self.tesseract_timeout: int = int(os.getenv("TESSERACT_TIMEOUT", "60"))

        # File upload limits
        self.max_upload_size_mb: int = int(os.getenv("MAX_UPLOAD_SIZE_MB", "10"))
        self.allowed_extensions: set[str] = {
            ".jpg",
            ".jpeg",
            ".png",
            ".bmp",
            ".tiff",
            ".tif",
            ".pdf",
        }
        self.allowed_mime_types: set[str] = {
            "image/jpeg",
            "image/png",
            "image/bmp",
            "image/tiff",
            "application/pdf",
        }

        # Matching thresholds
        self.match_threshold: float = float(os.getenv("MATCH_THRESHOLD", "0.8"))
        self.min_match_count: int = int(os.getenv("MIN_MATCH_COUNT", "2"))

        # CORS
        self.cors_origins: list[str] = [
            origin.strip()
            for origin in os.getenv(
                "CORS_ORIGINS",
                "http://localhost:3000,http://localhost:5173",
            ).split(",")
            if origin.strip()
        ]

        # Database
        self.database_url: str = os.getenv(
            "DATABASE_URL", "sqlite:///./verihire.db"
        )

        # Authentication
        self.secret_key: str = os.getenv("SECRET_KEY", "dev-secret-change-me")
        self.algorithm: str = os.getenv("ALGORITHM", "HS256")
        self.access_token_expire_minutes: int = int(
            os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "15")
        )
        self.refresh_token_expire_days: int = int(
            os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "7")
        )

        # Email (SMTP). When credentials are absent, dev mode logs tokens instead of sending.
        self.mail_smtp_host: str | None = os.getenv("MAIL_SMTP_HOST")
        self.mail_smtp_port: int = int(os.getenv("MAIL_SMTP_PORT", "587"))
        self.mail_smtp_user: str | None = os.getenv("MAIL_SMTP_USER")
        self.mail_smtp_pass: str | None = os.getenv("MAIL_SMTP_PASS")
        self.mail_from: str = os.getenv("MAIL_FROM", "noreply@localhost")
        self.mail_from_name: str = os.getenv("MAIL_FROM_NAME", "VeriHire")
        self.frontend_base_url: str = os.getenv(
            "FRONTEND_BASE_URL", "http://localhost:3000"
        ).rstrip("/")
        self.resend_api_key: str | None = os.getenv("RESEND_API_KEY") or None
        self.resend_from: str = os.getenv(
            "RESEND_FROM", "VeriHire <onboarding@resend.dev>"
        )
        self.gemini_api_key: str | None = os.getenv("GEMINI_API_KEY") or None
        self.gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

        smtp_ready = bool(
            self.mail_smtp_host and self.mail_smtp_user and self.mail_smtp_pass
        )
        self._is_dev_email_mode = not self.resend_api_key and not smtp_ready


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()


settings = get_settings()
