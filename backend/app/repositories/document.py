"""Document repository for data access operations."""

from typing import Optional, List

from sqlalchemy.orm import Session

from app.models.document import Document


class DocumentRepository:
    """Repository for Document model operations."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get(self, document_id: int) -> Optional[Document]:
        """Get a document by ID."""
        return self.db.query(Document).filter(Document.id == document_id).first()

    def get_for_candidate(
        self, document_id: int, candidate_id: int
    ) -> Optional[Document]:
        """Get a document only if it belongs to the given candidate (isolation)."""
        return (
            self.db.query(Document)
            .filter(Document.id == document_id, Document.candidate_id == candidate_id)
            .first()
        )

    def get_by_case(self, case_id: int) -> List[Document]:
        """Get all documents for a verification case."""
        return (
            self.db.query(Document)
            .filter(Document.verification_case_id == case_id)
            .all()
        )

    def list_for_application(
        self, application_id: int
    ) -> List[Document]:
        """Get all documents for an application."""
        return (
            self.db.query(Document)
            .filter(Document.application_id == application_id)
            .order_by(Document.created_at.desc())
            .all()
        )

    def list_for_candidate(
        self, candidate_id: int, skip: int = 0, limit: int = 50
    ) -> List[Document]:
        """List documents for a candidate."""
        return (
            self.db.query(Document)
            .filter(Document.candidate_id == candidate_id)
            .order_by(Document.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    def create(
        self,
        candidate_id: int,
        file_name: str,
        file_type: str,
        file_size: int,
        storage_path: str,
        verification_case_id: Optional[int] = None,
        status: str = "uploaded",
        storage_name: Optional[str] = None,
        category: Optional[str] = None,
        version: int = 1,
        application_id: Optional[int] = None,
    ) -> Document:
        """Create a new document record."""
        document = Document(
            candidate_id=candidate_id,
            application_id=application_id,
            verification_case_id=verification_case_id,
            file_name=file_name,
            storage_name=storage_name or file_name,
            file_type=file_type,
            file_size=file_size,
            storage_path=storage_path,
            category=category,
            version=version,
            status=status,
        )
        self.db.add(document)
        self.db.commit()
        self.db.refresh(document)
        return document

    def update_status(
        self, document_id: int, status: str
    ) -> Optional[Document]:
        """Update a document's processing status."""
        document = self.get(document_id)
        if document:
            document.status = status
            self.db.commit()
            self.db.refresh(document)
        return document

    def increment_version(self, document_id: int) -> Optional[Document]:
        """Bump the version number for a replaced document."""
        document = self.get(document_id)
        if document:
            document.version += 1
            self.db.commit()
            self.db.refresh(document)
        return document

    def get_by_storage_name(self, storage_name: str) -> Optional[Document]:
        """Get a document by its randomized storage name."""
        return (
            self.db.query(Document)
            .filter(Document.storage_name == storage_name)
            .first()
        )
