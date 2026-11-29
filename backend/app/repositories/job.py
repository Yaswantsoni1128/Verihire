"""Repository for job data access operations."""

from __future__ import annotations

from datetime import datetime
from typing import Optional, List

from sqlalchemy.orm import Session

from app.models.job import Job, JobEligibilityRule


class JobRepository:
    """Repository for Job model operations."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get(self, job_id: int) -> Optional[Job]:
        return self.db.query(Job).filter(Job.id == job_id).first()

    def list(
        self,
        skip: int = 0,
        limit: int = 50,
        status: Optional[str] = None,
        created_by: Optional[int] = None,
    ) -> List[Job]:
        query = self.db.query(Job)
        if status:
            query = query.filter(Job.status == status)
        if created_by is not None:
            query = query.filter(Job.created_by == created_by)
        return (
            query.order_by(Job.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    def create(
        self,
        created_by: int,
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
        application_open_date: Optional[datetime] = None,
        application_deadline: Optional[datetime] = None,
        recruitment_rounds: int = 1,
        status: str = "draft",
    ) -> Job:
        job = Job(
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
            created_by=created_by,
        )
        self.db.add(job)
        self.db.commit()
        self.db.refresh(job)
        return job

    def update(self, job: Job, **fields) -> Job:
        for key, value in fields.items():
            setattr(job, key, value)
        self.db.add(job)
        self.db.commit()
        self.db.refresh(job)
        return job

    def delete(self, job: Job) -> None:
        self.db.delete(job)
        self.db.commit()

    # ------------------------------------------------------------------
    # Eligibility rules
    # ------------------------------------------------------------------
    def create_rule(
        self,
        job_id: int,
        rule_id: str,
        rule_type: str,
        field: Optional[str] = None,
        operator: Optional[str] = None,
        required_value: Optional[str] = None,
        is_required: bool = True,
        description: Optional[str] = None,
    ) -> JobEligibilityRule:
        rule = JobEligibilityRule(
            job_id=job_id,
            rule_id=rule_id,
            rule_type=rule_type,
            field=field,
            operator=operator,
            required_value=required_value,
            is_required=is_required,
            description=description,
        )
        self.db.add(rule)
        self.db.commit()
        self.db.refresh(rule)
        return rule

    def replace_rules(self, job_id: int, rules: list[dict]) -> List[JobEligibilityRule]:
        """Replace all eligibility rules for a job (idempotent reset)."""
        self.db.query(JobEligibilityRule).filter(JobEligibilityRule.job_id == job_id).delete()
        self.db.commit()
        created: List[JobEligibilityRule] = []
        for rule in rules:
            created.append(
                self.create_rule(
                    job_id=job_id,
                    rule_id=rule.get("rule_id", "rule"),
                    rule_type=rule.get("rule_type", "custom"),
                    field=rule.get("field"),
                    operator=rule.get("operator"),
                    required_value=rule.get("required_value"),
                    is_required=rule.get("is_required", True),
                    description=rule.get("description"),
                )
            )
        return created

    def list_rules(self, job_id: int) -> List[JobEligibilityRule]:
        return (
            self.db.query(JobEligibilityRule)
            .filter(JobEligibilityRule.job_id == job_id)
            .order_by(JobEligibilityRule.created_at.asc())
            .all()
        )
