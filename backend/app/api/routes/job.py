"""API routes for job postings and eligibility rules."""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import (
    get_current_user,
    require_recruiter,
)
from app.core.database import get_db
from app.models.user import User
from app.repositories.job import JobRepository
from app.schemas.job import (
    JobCreate,
    JobEligibilityRuleBase,
    JobOut,
    JobUpdate,
)
from app.services.job import JobService
from app.services.job_copy import generate_job_copy

router = APIRouter(prefix="/jobs", tags=["jobs"])


class JobCopyIn(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    organization: Optional[str] = None
    min_education_level: Optional[str] = None
    min_experience_years: Optional[float] = None
    required_documents: list[str] = []


class JobCopyOut(BaseModel):
    description: str
    responsibilities: str
    required_qualifications: str
    application_instructions: str
    source: str


@router.post("/generate-copy", response_model=JobCopyOut)
def generate_copy(
    payload: JobCopyIn,
    current_user: User = Depends(require_recruiter),
):
    """Fill a job posting from the title and requirements. A model is used when a key is configured."""
    del current_user
    return generate_job_copy(
        title=payload.title,
        organization=payload.organization,
        min_education_level=payload.min_education_level,
        min_experience_years=payload.min_experience_years,
        required_documents=payload.required_documents,
    )


def _get_job_service(db: Session = Depends(get_db)) -> JobService:
    return JobService(db)


@router.post(
    "/", response_model=JobOut, status_code=status.HTTP_201_CREATED
)
def create_job(
    payload: JobCreate,
    service: JobService = Depends(_get_job_service),
    current_user: User = Depends(require_recruiter),
):
    """Create a new job posting (draft by default). Recruiter/admin only."""
    return service.create_job(
        creator=current_user,
        title=payload.title,
        organization=payload.organization,
        description=payload.description,
        responsibilities=payload.responsibilities,
        required_qualifications=payload.required_qualifications,
        required_documents=payload.required_documents,
        application_instructions=payload.application_instructions,
        min_education_level=payload.min_education_level,
        max_education_level=payload.max_education_level,
        min_graduation_year=payload.min_graduation_year,
        max_graduation_year=payload.max_graduation_year,
        min_marks_percentage=payload.min_marks_percentage,
        min_cgpa=payload.min_cgpa,
        backlog_allowed=payload.backlog_allowed,
        min_experience_years=payload.min_experience_years,
        application_open_date=payload.application_open_date,
        application_deadline=payload.application_deadline,
        recruitment_rounds=payload.recruitment_rounds,
        status=payload.status,
        eligibility_rules=[r.model_dump() for r in payload.eligibility_rules],
    )


@router.get("/", response_model=list[JobOut])
def list_jobs(
    skip: int = 0,
    limit: int = 50,
    status: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List jobs. Recruiters see their own jobs; candidates see published jobs."""
    repo = JobRepository(db)
    if current_user.role.name in ("candidate", "reviewer"):
        # Non-recruiters only see published jobs
        jobs = repo.list(skip=skip, limit=limit, status="published")
    else:
        jobs = repo.list(skip=skip, limit=limit, status=status, created_by=current_user.id)
    return jobs


@router.get("/{job_id}", response_model=JobOut)
def get_job(
    job_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get a job by ID."""
    repo = JobRepository(db)
    job = repo.get(job_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job not found",
        )
    if (
        job.status != "published"
        and current_user.role.name not in ("recruiter", "admin")
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This job is not published",
        )
    if (
        current_user.role.name in ("recruiter", "admin")
        and job.created_by != current_user.id
        and current_user.role.name != "admin"
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to view this job",
        )
    return job


@router.patch("/{job_id}", response_model=JobOut)
def update_job(
    job_id: int,
    payload: JobUpdate,
    service: JobService = Depends(_get_job_service),
    current_user: User = Depends(require_recruiter),
):
    """Update a job posting. Recruiter/admin only."""
    repo = JobRepository(service.db)
    job = repo.get(job_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job not found",
        )
    updates = payload.model_dump(exclude_unset=True)
    rules = updates.pop("eligibility_rules", None)
    if rules is not None:
        normalized = []
        for rule in rules:
            normalized.append(rule.model_dump() if hasattr(rule, "model_dump") else rule)
        updates["eligibility_rules"] = normalized
    return service.update_job(job, updates, current_user)


@router.post("/{job_id}/publish", response_model=JobOut)
def publish_job(
    job_id: int,
    service: JobService = Depends(_get_job_service),
    current_user: User = Depends(require_recruiter),
):
    """Publish a draft job. Recruiter/admin only."""
    repo = JobRepository(service.db)
    job = repo.get(job_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job not found",
        )
    return service.publish_job(job, current_user)


@router.delete("/{job_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_job(
    job_id: int,
    service: JobService = Depends(_get_job_service),
    current_user: User = Depends(require_recruiter),
):
    """Delete a draft or closed job. Recruiter/admin only."""
    repo = JobRepository(service.db)
    job = repo.get(job_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job not found",
        )
    service.delete_job(job, current_user)
    return None
