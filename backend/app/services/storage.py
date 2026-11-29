"""Private document storage.

Files are stored outside the web root with randomized server-side names so they
are never reachable through a public URL. Access is mediated by authenticated
endpoints that enforce candidate-level isolation.
"""

import os
import uuid
from pathlib import Path
from typing import Optional

from app.core.config import settings


class StorageService:
    """Service responsible for persisting uploaded documents privately."""

    def __init__(self, storage_root: Optional[str] = None) -> None:
        self.storage_root = Path(storage_root or os.getenv("STORAGE_ROOT", "data/uploads"))
        self.storage_root.mkdir(parents=True, exist_ok=True)

    def _storage_path(self) -> Path:
        return self.storage_root

    def store(
        self,
        file_bytes: bytes,
        original_filename: str,
        candidate_id: int,
    ) -> tuple[str, str, str]:
        """Store a file privately and return (storage_name, storage_path, storage_url_path).

        storage_name is a randomized server-side filename. storage_path is the
        absolute filesystem path. storage_url_path is a logical, non-public path
        used to serve the file through an authenticated download endpoint.
        """
        ext = Path(original_filename).suffix.lower()
        storage_name = f"{candidate_id}_{uuid.uuid4().hex}{ext}"
        storage_path = self._storage_path() / storage_name
        with open(storage_path, "wb") as f:
            f.write(file_bytes)
        return storage_name, str(storage_path), f"/documents/serve/{storage_name}"

    def read(self, storage_name: str) -> Optional[bytes]:
        """Read stored file bytes, or None if missing."""
        storage_path = self._storage_path() / storage_name
        if not storage_path.exists():
            return None
        with open(storage_path, "rb") as f:
            return f.read()

    def delete(self, storage_name: str) -> bool:
        """Delete a stored file. Returns True if deleted."""
        storage_path = self._storage_path() / storage_name
        try:
            if storage_path.exists():
                storage_path.unlink()
                return True
        except OSError:
            return False
        return False


storage_service = StorageService()
