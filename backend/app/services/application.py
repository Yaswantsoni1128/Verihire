"""Application submission business logic service."""

import json
from datetime import datetime, timezone
from typing import Optional

from fastapi import HTTPException, status, UploadFile
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.application import Application
from app.models.job import Job
from app.models.user import User
from app.repositories.application import ApplicationRepository
from app.repositories.document import DocumentRepository
from app.services.storage import storage_service
from app.services.file_validation import FileValidationService, FileValidationError


class ApplicationService:
    """Service responsible for application drafts, submission, and documents."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.app_repo = ApplicationRepository(db)
        self.doc_repo = DocumentRepository(db)
        self.validation_service = FileValidationService()

    # ------------------------------------------------------------------
    # Drafts
    # ------------------------------------------------------------------
    def get_or_create_draft(
        self, candidate: User, job: Job, application_data: Optional[dict] = None
    ) -> Application:
        """Return the existing draft for this candidate+job, or create one.

        Only one active draft per candidate and job is allowed (no duplicate
        active applications unless business rules allow them).
        """
        existing = (
            self.db.query(Application)
            .filter(
                Application.candidate_id == candidate.id,
                Application.job_id == job.id,
                Application.status != "WITHDRAWN",
            )
            .order_by(Application.id.desc())
            .first()
        )
        if existing and existing.status != "DRAFT":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="You already applied to this job.",
            )
        data = json.dumps(application_data) if application_data is not None else None
        return self.app_repo.create_draft(
            candidate_id=candidate.id,
            job_id=job.id,
            application_data=data,
        )

    def save_draft(
        self,
        application: Application,
        candidate: User,
        application_data: Optional[dict] = None,
    ) -> Application:
        """Save draft form data. Candidate isolation enforced by the caller."""
        if application.candidate_id != candidate.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only edit your own applications",
            )
        if application.status != "DRAFT":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only a draft can be edited",
            )
        data = json.dumps(application_data) if application_data is not None else None
        return self.app_repo.update(application, application_data=data)

    # ------------------------------------------------------------------
    # Submission
    # ------------------------------------------------------------------
    def submit_application(self, application: Application, candidate: User) -> Application:
        """Submit a draft application.

        Validates that all required documents for the job are present, then
        transitions the application to SUBMITTED and prepares a verification run.
        """
        if application.candidate_id != candidate.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only submit your own applications",
            )
        if application.status != "DRAFT":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Only a draft can be submitted",
            )

        job = self.db.query(Job).filter(Job.id == application.job_id).first()
        if not job:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Job not found",
            )
        if job.status != "published":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot submit to a job that is not published",
            )
        # Deadline enforcement
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        if job.application_deadline and now > job.application_deadline:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="The application deadline has passed",
            )

        # Required-document check
        required = self._parse_required_documents(job.required_documents)
        uploaded_docs = self.doc_repo.list_for_application(application.id)
        uploaded_categories = {d.category for d in uploaded_docs if d.category}
        missing = [cat for cat in required if cat not in uploaded_categories]
        if missing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Required documents missing: " + ", ".join(missing)
                    + ". Upload them before submitting."
                ),
            )

        return self.app_repo.submit(application)

    def withdraw_application(self, application: Application, candidate: User) -> Application:
        """Withdraw an application where permitted."""
        if application.candidate_id != candidate.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only withdraw your own applications",
            )
        if application.status in ("REJECTED", "WITHDRAWN"):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Application already {application.status.lower()}",
            )
        return self.app_repo.update(application, status="WITHDRAWN")

    # ------------------------------------------------------------------
    # Documents
    # ------------------------------------------------------------------
    def upload_document(
        self,
        candidate: User,
        file: UploadFile,
        category: Optional[str] = None,
        application_id: Optional[int] = None,
    ) -> dict:
        """Validate, store privately, and record an uploaded document."""
        file_bytes = file.file.read() if hasattr(file, "file") else b""
        filename = file.filename or "document"
        content_type = file.content_type
        file_size = len(file_bytes)

        try:
            detected_mime = self.validation_service.validate(
                filename=filename,
                content_type=content_type,
                file_size=file_size,
                file_bytes=file_bytes,
            )
        except FileValidationError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=str(exc),
            )

        if application_id is not None:
            application = self.app_repo.get_for_candidate(application_id, candidate.id)
            if not application:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Application not found or not accessible",
                )

        storage_name, storage_path, _ = storage_service.store(
            file_bytes, filename, candidate.id
        )
        document = self.doc_repo.create(
            candidate_id=candidate.id,
            application_id=application_id,
            file_name=filename,
            storage_name=storage_name,
            file_type=detected_mime,
            file_size=file_size,
            storage_path=storage_path,
            category=category,
            status="UPLOADED",
        )
        return {
            "id": document.id,
            "file_name": document.file_name,
            "category": document.category,
            "status": document.status,
            "version": document.version,
            "storage_path": storage_path,
        }

    def _parse_required_documents(self, required_documents: Optional[str]) -> list[str]:
        if not required_documents:
            return []
        try:
            data = json.loads(required_documents)
            if isinstance(data, list):
                return [str(d) for d in data]
        except (json.JSONDecodeError, TypeError):
            pass
        return [d.strip() for d in required_documents.split(",") if d.strip()]
