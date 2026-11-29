"""Repository for application and record data access operations."""

from typing import Optional, List

from sqlalchemy.orm import Session

from app.models.application import (
    Application,
    EducationRecord,
    ExperienceRecord,
    ResearchPublication,
)


class ApplicationRepository:
    """Repository for Application model operations."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get(self, application_id: int) -> Optional[Application]:
        return self.db.query(Application).filter(Application.id == application_id).first()

    def list_for_candidate(
        self,
        candidate_id: int,
        skip: int = 0,
        limit: int = 50,
        job_id: Optional[int] = None,
        status: Optional[str] = None,
    ) -> List[Application]:
        query = self.db.query(Application).filter(Application.candidate_id == candidate_id)
        if job_id is not None:
            query = query.filter(Application.job_id == job_id)
        if status:
            query = query.filter(Application.status == status)
        return (
            query.order_by(Application.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    def list_for_job(
        self,
        job_id: int,
        skip: int = 0,
        limit: int = 50,
        status: Optional[str] = None,
    ) -> List[Application]:
        query = self.db.query(Application).filter(Application.job_id == job_id)
        if status:
            query = query.filter(Application.status == status)
        return (
            query.order_by(Application.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    def get_for_candidate(self, application_id: int, candidate_id: int) -> Optional[Application]:
        """Get an application only if it belongs to the given candidate (isolation)."""
        return (
            self.db.query(Application)
            .filter(Application.id == application_id, Application.candidate_id == candidate_id)
            .first()
        )

    def create_draft(
        self,
        candidate_id: int,
        job_id: int,
        application_data: Optional[str] = None,
    ) -> Application:
        """Create a draft application. One draft per candidate+job is allowed."""
        existing = (
            self.db.query(Application)
            .filter(
                Application.candidate_id == candidate_id,
                Application.job_id == job_id,
                Application.status == "DRAFT",
            )
            .first()
        )
        if existing:
            return existing
        application = Application(
            candidate_id=candidate_id,
            job_id=job_id,
            application_data=application_data,
            status="DRAFT",
        )
        self.db.add(application)
        self.db.commit()
        self.db.refresh(application)
        return application

    def update(self, application: Application, **fields) -> Application:
        for key, value in fields.items():
            setattr(application, key, value)
        self.db.add(application)
        self.db.commit()
        self.db.refresh(application)
        return application

    def submit(self, application: Application) -> Application:
        application.status = "SUBMITTED"
        from datetime import datetime, timezone
        application.submitted_at = datetime.now(timezone.utc).replace(tzinfo=None)
        self.db.add(application)
        self.db.commit()
        self.db.refresh(application)
        return application

    # ------------------------------------------------------------------
    # Education records
    # ------------------------------------------------------------------
    def create_education_record(self, application_id: int, **fields) -> EducationRecord:
        record = EducationRecord(application_id=application_id, **fields)
        self.db.add(record)
        self.db.commit()
        self.db.refresh(record)
        return record

    def list_education_records(self, application_id: int) -> List[EducationRecord]:
        return (
            self.db.query(EducationRecord)
            .filter(EducationRecord.application_id == application_id)
            .order_by(EducationRecord.created_at.asc())
            .all()
        )

    # ------------------------------------------------------------------
    # Experience records
    # ------------------------------------------------------------------
    def create_experience_record(self, application_id: int, **fields) -> ExperienceRecord:
        record = ExperienceRecord(application_id=application_id, **fields)
        self.db.add(record)
        self.db.commit()
        self.db.refresh(record)
        return record

    def list_experience_records(self, application_id: int) -> List[ExperienceRecord]:
        return (
            self.db.query(ExperienceRecord)
            .filter(ExperienceRecord.application_id == application_id)
            .order_by(ExperienceRecord.created_at.asc())
            .all()
        )

    # ------------------------------------------------------------------
    # Research publications
    # ------------------------------------------------------------------
    def create_research_publication(self, application_id: int, **fields) -> ResearchPublication:
        record = ResearchPublication(application_id=application_id, **fields)
        self.db.add(record)
        self.db.commit()
        self.db.refresh(record)
        return record

    def list_research_publications(self, application_id: int) -> List[ResearchPublication]:
        return (
            self.db.query(ResearchPublication)
            .filter(ResearchPublication.application_id == application_id)
            .order_by(ResearchPublication.created_at.asc())
            .all()
        )
