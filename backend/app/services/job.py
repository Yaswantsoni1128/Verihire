"""Job posting business logic service."""

from __future__ import annotations

from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.job import Job
from app.models.user import User
from app.repositories.job import JobRepository

ALLOWED_STATUSES = {"draft", "published", "closed", "archived"}

# Legal status transitions for a job posting.
VALID_TRANSITIONS = {
    "draft": {"published", "closed", "archived"},
    "published": {"closed", "archived"},
    "closed": {"archived"},
    "archived": set(),
}


class JobService:
    """Service responsible for job posting lifecycle and eligibility rules."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = JobRepository(db)

    def create_job(
        self,
        creator: User,
        title: str,
        organization: Optional[str] = None,
        description: Optional[str] = None,
        responsibilities: Optional[str] = None,
        required_qualifications: Optional[str] = None,
        required_documents: Optional[str] = None,
        application_instructions: Optional[str] = None,
        min_education_level: Optional[str] = None,
        max_education_level: Optional[str] = None,
        min_graduation_year: Optional[int] = None,
        max_graduation_year: Optional[int] = None,
        min_marks_percentage: Optional[float] = None,
        min_cgpa: Optional[float] = None,
        backlog_allowed: bool = False,
        min_experience_years: Optional[float] = None,
        application_open_date=None,
        application_deadline=None,
        recruitment_rounds: int = 1,
        status: str = "draft",
        eligibility_rules: Optional[list[dict]] = None,
    ) -> Job:
        if creator.role.name not in ("recruiter", "admin"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only recruiters and administrators can create jobs",
            )
        if status not in ALLOWED_STATUSES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid job status: {status}",
            )

        job = self.repo.create(
            created_by=creator.id,
            title=title,
            organization=organization,
            description=description,
            responsibilities=responsibilities,
            required_qualifications=required_qualifications,
            required_documents=required_documents,
            application_instructions=application_instructions,
            min_education_level=min_education_level,
            max_education_level=max_education_level,
            min_graduation_year=min_graduation_year,
            max_graduation_year=max_graduation_year,
            min_marks_percentage=min_marks_percentage,
            min_cgpa=min_cgpa,
            backlog_allowed=backlog_allowed,
            min_experience_years=min_experience_years,
            application_open_date=application_open_date,
            application_deadline=application_deadline,
            recruitment_rounds=recruitment_rounds,
            status=status,
        )

        if eligibility_rules:
            self.repo.replace_rules(job.id, eligibility_rules)

        return job

    def update_job(self, job: Job, updates: dict, actor: User) -> Job:
        if actor.role.name not in ("recruiter", "admin"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only recruiters and administrators can update jobs",
            )
        if job.created_by != actor.id and actor.role.name != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only manage jobs you created",
            )
        if "status" in updates:
            new_status = updates["status"]
            if new_status not in ALLOWED_STATUSES:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Invalid job status: {new_status}",
                )
            allowed = VALID_TRANSITIONS.get(job.status, set())
            if new_status != job.status and new_status not in allowed:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Cannot transition job from '{job.status}' to '{new_status}'",
                )

        rules = updates.pop("eligibility_rules", None)
        job = self.repo.update(job, **updates)
        if rules is not None:
            self.repo.replace_rules(job.id, rules)
        return job

    def publish_job(self, job: Job, actor: User) -> Job:
        """Publish a draft job after validating eligibility rules are configured."""
        if actor.role.name not in ("recruiter", "admin"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only recruiters and administrators can publish jobs",
            )
        if job.created_by != actor.id and actor.role.name != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only manage jobs you created",
            )
        if job.status != "draft":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Only draft jobs can be published (current: {job.status})",
            )
        if not job.title:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Job must have a title before publishing",
            )
        return self.repo.update(job, status="published")

    def delete_job(self, job: Job, actor: User) -> None:
        if actor.role.name not in ("recruiter", "admin"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only recruiters and administrators can delete jobs",
            )
        if job.created_by != actor.id and actor.role.name != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only manage jobs you created",
            )
        if job.status == "published":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Close a published job before deleting it",
            )
        self.repo.delete(job)
