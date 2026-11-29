"""Verification pipeline service.

Reuses the existing verification engine (OCRService, ExtractionService,
MatchingService, FileValidationService) to process the documents attached to a
submitted application and persist structured, explainable results.
"""

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.application import Application
from app.models.document import Document
from app.models.user import User
from app.models.verification import (
    ExtractedField,
    FieldComparison,
    VerificationRun,
)
from app.repositories.application import ApplicationRepository
from app.repositories.document import DocumentRepository
from app.services.extraction import ExtractionService
from app.services.matching import MatchingService
from app.services.ocr import OCRService
from app.services.storage import storage_service
from app.services.file_validation import FileValidationService, FileValidationError


class VerificationPipelineService:
    """Orchestrates document verification for a submitted application.

    Responsibilities:
      - Read each attached document from private storage.
      - Validate file type/size via FileValidationService (no extension trust).
      - Extract text via OCRService.
      - Extract structured fields via ExtractionService (identity documents).
      - Compare extracted values with submitted form values via MatchingService.
      - Persist VerificationRun, ExtractedField, FieldComparison records.
      - Update document processing statuses (never fabricate extracted data).
    """

    IDENTITY_CATEGORIES = {"identity", "id_proof", "aadhaar", "pan", "id"}

    # Form field -> extraction attribute -> display label for identity docs
    IDENTITY_FIELD_MAP = {
        "full_name": ("extracted_name", "Full name"),
        "pan_number": ("extracted_pan", "PAN number"),
        "aadhaar_number": ("extracted_aadhaar", "Aadhaar number"),
    }

    def __init__(self, db: Session) -> None:
        self.db = db
        self.ocr_service = OCRService()
        self.extraction_service = ExtractionService()
        self.matching_service = MatchingService(threshold=settings.match_threshold)
        self.validation_service = FileValidationService()
        self.app_repo = ApplicationRepository(db)
        self.doc_repo = DocumentRepository(db)

    # ------------------------------------------------------------------
    # Entry point
    # ------------------------------------------------------------------
    def process_application(
        self, application_id: int, actor: User
    ) -> VerificationRun:
        """Run verification for a submitted application."""
        application = self.app_repo.get(application_id)
        if not application:
            raise ValueError(f"Application {application_id} not found")
        if application.candidate_id != actor.id and actor.role.name not in (
            "recruiter",
            "reviewer",
            "admin",
        ):
            raise ValueError("Not authorized to verify this application")

        run = VerificationRun(
            application_id=application_id,
            status="RUNNING",
            started_at=datetime.now(timezone.utc).replace(tzinfo=None),
        )
        self.db.add(run)
        self.db.commit()
        self.db.refresh(run)

        try:
            self._process_documents(run, application)
            run = self._finalize_run(run, application)
            # Eager-load relationships while the session is still open so the
            # returned object can be serialized after the session closes.
            _ = run.extracted_fields
            _ = run.field_comparisons
        except Exception as exc:  # noqa: BLE001 - mark run failed, do not fabricate data
            self.db.rollback()
            run.status = "FAILED"
            run.error_message = str(exc)
            run.completed_at = datetime.now(timezone.utc).replace(tzinfo=None)
            self.db.add(run)
            self.db.commit()
            self.db.refresh(run)

        return run

    # ------------------------------------------------------------------
    # Document processing
    # ------------------------------------------------------------------
    def _process_documents(
        self,
        run: VerificationRun,
        application: Application,
    ) -> None:
        documents = self.doc_repo.list_for_application(application.id)
        if not documents:
            # No documents to verify: record incomplete outcome.
            run.overall_outcome = "incomplete"
            return

        form_data = self._parse_form_data(application.application_data)

        for document in documents:
            self._process_single_document(run, application, document, form_data)

        self.db.commit()

    def _process_single_document(
        self,
        run: VerificationRun,
        application: Application,
        document: Document,
        form_data: dict,
    ) -> None:
        """Process one document: validate, OCR, extract, compare, persist."""
        try:
            file_bytes = storage_service.read(document.storage_name)
        except Exception:
            file_bytes = None

        if not file_bytes:
            self.doc_repo.update_status(document.id, "PROCESSING_FAILED")
            self._add_extracted_field(
                run, document, "_storage_error", None, "storage", None
            )
            return

        try:
            detected_mime = self.validation_service.validate(
                filename=document.file_name,
                content_type=document.file_type,
                file_size=document.file_size,
                file_bytes=file_bytes,
            )
        except FileValidationError:
            self.doc_repo.update_status(document.id, "INVALID_FORMAT")
            return

        raw_text = self.ocr_service.extract(file_bytes, detected_mime)

        if not raw_text:
            # OCR failed or no readable text: do not invent field values.
            # Still score each typed identity field as unmatched so the
            # recruiter can see that none of the form was confirmed.
            self.doc_repo.update_status(document.id, "NEEDS_REVIEW")
            self._add_extracted_field(
                run, document, "_ocr_empty", None, "ocr", None
            )
            self._add_comparison(
                run, "_ocr_empty", None, None, matched=False, score=0.0
            )
            if (document.category or "").lower() in self.IDENTITY_CATEGORIES:
                self._compare_identity_fields(
                    run, form_data, self.extraction_service.extract("")
                )
            return

        is_identity = (document.category or "").lower() in self.IDENTITY_CATEGORIES

        if is_identity:
            extraction = self.extraction_service.extract(raw_text)
            self._persist_identity_extraction(run, document, extraction, raw_text)
            self._compare_identity_fields(run, form_data, extraction)
            self.doc_repo.update_status(document.id, "PROCESSED")
        else:
            # Non-identity documents: preserve raw text only; structured
            # extraction is not reliably supported by the existing engine.
            self._add_extracted_field(
                run, document, "raw_text", raw_text, "ocr", None
            )
            self.doc_repo.update_status(document.id, "NEEDS_REVIEW")

    # ------------------------------------------------------------------
    # Persistence helpers
    # ------------------------------------------------------------------
    def _add_extracted_field(
        self,
        run: VerificationRun,
        document: Document | None,
        field_name: str,
        extracted_value: Optional[str],
        method: Optional[str],
        confidence: Optional[float],
    ) -> None:
        field = ExtractedField(
            verification_run_id=run.id,
            document_id=document.id if document else None,
            field_name=field_name,
            extracted_value=extracted_value,
            extraction_method=method,
            confidence_score=confidence,
        )
        self.db.add(field)

    def _add_comparison(
        self,
        run: VerificationRun,
        field_name: str,
        form_value: Optional[str],
        extracted_value: Optional[str],
        matched: bool,
        score: float,
    ) -> None:
        comparison = FieldComparison(
            verification_run_id=run.id,
            field_name=field_name,
            form_value=form_value,
            extracted_value=extracted_value,
            matched=1 if matched else 0,
            similarity_score=round(score, 4),
        )
        self.db.add(comparison)

    def _persist_identity_extraction(
        self,
        run: VerificationRun,
        document: Document,
        extraction,
        raw_text: str,
    ) -> None:
        self._add_extracted_field(
            run, document, "raw_text", raw_text, "ocr", None
        )
        for attr in ("extracted_name", "extracted_pan", "extracted_aadhaar"):
            value = getattr(extraction, attr, None)
            field_name = attr.replace("extracted_", "")
            self._add_extracted_field(
                run, document, field_name, value, "regex", None
            )

    def _compare_identity_fields(
        self,
        run: VerificationRun,
        form_data: dict,
        extraction,
    ) -> None:
        for form_field, (extraction_attr, _label) in self.IDENTITY_FIELD_MAP.items():
            form_value = form_data.get(form_field)
            extracted_value = getattr(extraction, extraction_attr, None)
            match_result = self.matching_service.compare_field(
                form_field, form_value, extracted_value
            )
            self._add_comparison(
                run,
                form_field,
                match_result.form_value or None,
                match_result.extracted_value or None,
                match_result.matched,
                match_result.similarity_score,
            )

    # ------------------------------------------------------------------
    # Finalization
    # ------------------------------------------------------------------
    def _finalize_run(
        self, run: VerificationRun, application: Application
    ) -> VerificationRun:
        comparisons = (
            self.db.query(FieldComparison)
            .filter(FieldComparison.verification_run_id == run.id)
            .all()
        )
        ocr_empty = (
            self.db.query(ExtractedField)
            .filter(
                ExtractedField.verification_run_id == run.id,
                ExtractedField.field_name == "_ocr_empty",
            )
            .first()
        )

        if ocr_empty:
            overall_outcome = "needs_review"
        elif not comparisons:
            overall_outcome = "incomplete"
        else:
            all_matched = all(c.matched == 1 for c in comparisons)
            any_mismatch = any(c.matched == 0 for c in comparisons)
            overall_outcome = "passed" if all_matched else "needs_review"

        run.status = "COMPLETED"
        run.overall_outcome = overall_outcome
        run.completed_at = datetime.now(timezone.utc).replace(tzinfo=None)
        self.db.add(run)
        self.db.commit()
        self.db.refresh(run)
        return run

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------
    def _parse_form_data(self, application_data: Optional[str]) -> dict:
        if not application_data:
            return {}
        import json

        try:
            data = json.loads(application_data)
            return data if isinstance(data, dict) else {}
        except Exception:
            return {}
