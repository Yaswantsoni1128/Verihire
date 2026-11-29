"""API routes for applications and document uploads."""

import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_candidate, require_recruiter
from app.core.database import get_db
from app.models.application import Application
from app.models.job import Job
from app.models.user import User
from app.models.verification import VerificationRun
from app.repositories.application import ApplicationRepository
from app.repositories.document import DocumentRepository
from app.schemas.application import (
    ApplicationCreate,
    ApplicationOut,
    ApplicationUpdate,
    DocumentOut,
)
from app.schemas.job import JobOut
from app.schemas.verification_pipeline import VerificationRunOut
from app.services.application import ApplicationService
from app.services.application_workflow import ApplicationWorkflowService
from app.services.storage import storage_service
from app.services.verification_pipeline import VerificationPipelineService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/applications", tags=["applications"])


def _get_app_service(db: Session = Depends(get_db)) -> ApplicationService:
    return ApplicationService(db)


def _get_pipeline_service(db: Session = Depends(get_db)) -> VerificationPipelineService:
    return VerificationPipelineService(db)


def _verify_after_submit(
    application_id: int,
    actor: User,
    service: ApplicationService,
    pipeline: VerificationPipelineService,
) -> None:
    """Run OCR verification and advance status. Never fails the submit itself."""
    try:
        run = pipeline.process_application(application_id, actor)
    except Exception:
        logger.exception(
            "Automatic verification failed for application %s", application_id
        )
        return
    if run.status != "COMPLETED" or not run.overall_outcome:
        return
    try:
        fresh = service.app_repo.get(application_id)
        if fresh is None or fresh.status != "SUBMITTED":
            return
        ApplicationWorkflowService(service.db).advance_after_verification(
            fresh,
            run.overall_outcome,
            actor_type="system",
            actor_id=actor.id,
        )
    except Exception:
        logger.exception(
            "Could not advance application %s after verification", application_id
        )


@router.post("/draft", response_model=ApplicationOut, status_code=status.HTTP_201_CREATED)
def create_or_get_draft(
    payload: ApplicationCreate,
    service: ApplicationService = Depends(_get_app_service),
    current_user: User = Depends(require_candidate),
):
    """Get or create the draft application for this candidate and job."""
    from app.repositories.job import JobRepository

    db = service.db
    job_repo = JobRepository(db)
    job = job_repo.get(payload.job_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job not found",
        )
    application = service.get_or_create_draft(
        candidate=current_user, job=job,
        application_data=payload.application_data,
    )
    # Persist provided records if this is a fresh draft
    if not application.education_records and payload.education_records:
        for rec in payload.education_records:
            service.app_repo.create_education_record(application.id, **rec.model_dump())
    if not application.experience_records and payload.experience_records:
        for rec in payload.experience_records:
            service.app_repo.create_experience_record(application.id, **rec.model_dump())
    if not application.research_publications and payload.research_publications:
        for pub in payload.research_publications:
            service.app_repo.create_research_publication(application.id, **pub.model_dump())
    db.refresh(application)
    return application


@router.put("/{application_id}/draft", response_model=ApplicationOut)
def save_draft(
    application_id: int,
    payload: ApplicationUpdate,
    service: ApplicationService = Depends(_get_app_service),
    current_user: User = Depends(require_candidate),
):
    """Save draft form data (autosave). Candidate isolation enforced."""
    application = service.app_repo.get_for_candidate(application_id, current_user.id)
    if not application:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )
    return service.save_draft(application, current_user, payload.application_data)


@router.post("/{application_id}/submit", response_model=ApplicationOut)
def submit_application(
    application_id: int,
    service: ApplicationService = Depends(_get_app_service),
    pipeline: VerificationPipelineService = Depends(_get_pipeline_service),
    current_user: User = Depends(require_candidate),
):
    """Submit a draft application, then run identity verification.

    Document OCR failures do not undo a successful submission. The candidate
    can still open the status page and a recruiter can run verification again
    while the application remains submitted.
    """
    application = service.app_repo.get_for_candidate(application_id, current_user.id)
    if not application:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )
    submitted = service.submit_application(application, current_user)
    _verify_after_submit(submitted.id, current_user, service, pipeline)
    return service.app_repo.get(submitted.id) or submitted


@router.post(
    "/{application_id}/verify", response_model=VerificationRunOut
)
def run_verification(
    application_id: int,
    db: Session = Depends(get_db),
    pipeline: VerificationPipelineService = Depends(_get_pipeline_service),
    current_user: User = Depends(get_current_user),
):
    """Run the document verification pipeline for a submitted application.

    Reuses the existing OCR + extraction + matching engine. Persists structured
    results without fabricating extracted data when OCR fails.
    """
    app_repo = ApplicationRepository(db)
    application = app_repo.get(application_id)
    if not application:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )
    if (
        current_user.role.name == "candidate"
        and application.candidate_id != current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only verify your own applications",
        )
    if application.status != "SUBMITTED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only submitted applications can be verified",
        )
    return pipeline.process_application(application_id, current_user)


@router.get("/{application_id}/verification", response_model=VerificationRunOut)
def get_verification_run(
    application_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get the latest verification run and its field-level results."""
    app_repo = ApplicationRepository(db)
    application = app_repo.get(application_id)
    if not application:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )
    if (
        current_user.role.name == "candidate"
        and application.candidate_id != current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only view your own verification results",
        )
    run = (
        db.query(VerificationRun)
        .filter(VerificationRun.application_id == application_id)
        .order_by(VerificationRun.created_at.desc())
        .first()
    )
    if not run:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No verification run found for this application",
        )
    return run


@router.post("/{application_id}/withdraw", response_model=ApplicationOut)
def withdraw_application(
    application_id: int,
    service: ApplicationService = Depends(_get_app_service),
    current_user: User = Depends(require_candidate),
):
    """Withdraw an application."""
    application = service.app_repo.get_for_candidate(application_id, current_user.id)
    if not application:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )
    return service.withdraw_application(application, current_user)


@router.get("/", response_model=list[ApplicationOut])
def list_my_applications(
    skip: int = 0,
    limit: int = 50,
    job_id: Optional[int] = None,
    status: Optional[str] = None,
    service: ApplicationService = Depends(_get_app_service),
    current_user: User = Depends(require_candidate),
):
    """List the authenticated candidate's applications."""
    return service.app_repo.list_for_candidate(
        candidate_id=current_user.id,
        skip=skip,
        limit=limit,
        job_id=job_id,
        status=status,
    )


@router.get("/{application_id}", response_model=ApplicationOut)
def get_application(
    application_id: int,
    service: ApplicationService = Depends(_get_app_service),
    current_user: User = Depends(get_current_user),
):
    """Get an application. Candidates see only their own; recruiters/admins see any."""
    if current_user.role.name == "candidate":
        application = service.app_repo.get_for_candidate(application_id, current_user.id)
    else:
        application = service.app_repo.get(application_id)
    if not application:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )
    return application


# ---------------------------------------------------------------------------
# Recruiter: applications for a job they manage
# ---------------------------------------------------------------------------

@router.get("/job/{job_id}", response_model=list[ApplicationOut])
def list_applications_for_job(
    job_id: int,
    skip: int = 0,
    limit: int = 50,
    status_filter: Optional[str] = None,
    service: ApplicationService = Depends(_get_app_service),
    current_user: User = Depends(require_recruiter),
):
    """List applications for a job (recruiter must manage the job)."""
    from app.repositories.job import JobRepository

    job_repo = JobRepository(service.db)
    job = job_repo.get(job_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job not found",
        )
    if job.created_by != current_user.id and current_user.role.name != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to view applications for this job",
        )
    return service.app_repo.list_for_job(
        job_id=job_id, skip=skip, limit=limit, status=status_filter
    )


# ---------------------------------------------------------------------------
# Document upload
# ---------------------------------------------------------------------------

@router.get("/{application_id}/documents", response_model=list[DocumentOut])
def list_application_documents(
    application_id: int,
    service: ApplicationService = Depends(_get_app_service),
    current_user: User = Depends(get_current_user),
):
    """List documents attached to an application."""
    if current_user.role.name == "candidate":
        application = service.app_repo.get_for_candidate(application_id, current_user.id)
    else:
        application = service.app_repo.get(application_id)
    if not application:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )
    if current_user.role.name == "recruiter":
        job = service.db.query(Job).filter(Job.id == application.job_id).first()
        if not job or job.created_by != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only view documents for your own jobs",
            )
    return service.doc_repo.list_for_application(application_id)


@router.post("/{application_id}/documents", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
def upload_document(
    application_id: int,
    category: Optional[str] = Form(None),
    file: UploadFile = File(...),
    service: ApplicationService = Depends(_get_app_service),
    current_user: User = Depends(require_candidate),
):
    """Upload a supporting document for an application."""
    result = service.upload_document(
        candidate=current_user, file=file, category=category, application_id=application_id
    )
    document = service.doc_repo.get(result["id"])
    return document


@router.get("/documents", response_model=list[DocumentOut])
def list_my_documents(
    skip: int = 0,
    limit: int = 50,
    service: ApplicationService = Depends(_get_app_service),
    current_user: User = Depends(require_candidate),
):
    """List the authenticated candidate's documents."""
    return service.doc_repo.list_for_candidate(
        candidate_id=current_user.id, skip=skip, limit=limit
    )


@router.get("/documents/serve/{storage_name}")
def serve_document(
    storage_name: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Serve a privately stored document to its owner (authenticated download)."""
    from fastapi.responses import StreamingResponse

    doc_repo = DocumentRepository(db)
    document = doc_repo.get_by_storage_name(storage_name)
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )
    # Candidate-level isolation: candidates only download their own documents.
    if current_user.role.name == "candidate" and document.candidate_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to download this document",
        )

    data = storage_service.read(document.storage_name)
    if data is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document file not found on storage",
        )
    return StreamingResponse(
        iter([data]),
        media_type=document.file_type or "application/octet-stream",
        headers={"Content-Disposition": f'attachment; filename="{document.file_name}"'},
    )
