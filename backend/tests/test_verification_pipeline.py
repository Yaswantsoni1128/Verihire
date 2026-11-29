"""Verification pipeline tests (reuses the existing OCR engine)."""

import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app


def _unique_email(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8]}@example.com"


def _register(client: TestClient, email: str, role: str = "candidate"):
    return client.post(
        "/auth/register",
        json={"email": email, "password": "Secret1234", "full_name": "Test User", "role": role},
    )


def _login(client: TestClient, email: str, password: str = "Secret1234"):
    return client.post("/auth/login", json={"email": email, "password": password})


def _auth_headers(client: TestClient, email: str, role: str = "candidate"):
    _register(client, email, role=role)
    token = _login(client, email).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _make_png() -> bytes:
    return (
        b"\x89PNG\r\n\x1a\n"
        b"\x00\x00\x00\rIHDR\x00\x00\x00\x08\x00\x00\x00\x08\x08\x06\x00\x00\x00"
        b"\x1f\xf3\xff\xa4"
        b"\x00\x00\x00\x01sRGB\x00\xae\xce\x1c\xe9"
        b"\x00\x00\x00\x04gAMA\x00\x00\xb1\x8f\x0b\xfc"
        b"\x00\x00\x00\tpHYs\x00\x00\x0e\xc3\x00\x00\x0e\xc3\x01"
        b"\x00\x00\x00\x0cIDATx\x9cc\xf8\x0f\x00\x00\x01\x01\x01\x00\x18\xdd\x8d\xb4"
        b"\x00\x00\x00\x00IEND\xaeB`\x82"
    )


class TestVerificationPipeline:
    def _setup(self, client: TestClient):
        recruiter_headers = _auth_headers(client, _unique_email("r"), role="recruiter")
        resp = client.post(
            "/jobs/",
            json={
                "title": "Software Engineer",
                "required_documents": '["id_proof"]',
                "application_deadline": (
                    datetime.now(timezone.utc) + timedelta(days=30)
                ).isoformat(),
                "status": "draft",
            },
            headers=recruiter_headers,
        )
        assert resp.status_code == 201, resp.text
        job_id = resp.json()["id"]
        client.post(f"/jobs/{job_id}/publish", headers=recruiter_headers)

        cand_headers = _auth_headers(client, _unique_email("c"))
        draft = client.post(
            "/applications/draft",
            json={
                "job_id": job_id,
                "application_data": {
                    "full_name": "John Doe",
                    "pan_number": "ABCDE1234F",
                    "aadhaar_number": "123456789012",
                },
            },
            headers=cand_headers,
        )
        assert draft.status_code == 201
        app_id = draft.json()["id"]

        upload = client.post(
            f"/applications/{app_id}/documents",
            data={"category": "id_proof"},
            files={"file": ("id.png", _make_png(), "image/png")},
            headers=cand_headers,
        )
        assert upload.status_code == 201, upload.text

        submit = client.post(f"/applications/{app_id}/submit", headers=cand_headers)
        assert submit.status_code == 200, submit.text
        assert submit.json()["status"] == "SUBMITTED"

        return cand_headers, app_id

    def test_verification_run_records_results_without_fabricating_data(
        self, client: TestClient
    ):
        cand_headers, app_id = self._setup(client)

        # Run verification (Tesseract not installed locally -> OCR returns empty)
        resp = client.post(
            f"/applications/{app_id}/verify", headers=cand_headers
        )
        assert resp.status_code == 200, resp.text
        run = resp.json()
        assert run["id"] is not None
        assert run["status"] == "COMPLETED"
        # OCR returned no text -> needs_review, not a fabricated pass
        assert run["overall_outcome"] == "needs_review"
        # No extracted values should be fabricated
        for ef in run["extracted_fields"]:
            assert ef["extracted_value"] is None

    def test_get_verification_run(self, client: TestClient):
        cand_headers, app_id = self._setup(client)
        client.post(f"/applications/{app_id}/verify", headers=cand_headers)

        resp = client.get(f"/applications/{app_id}/verification", headers=cand_headers)
        assert resp.status_code == 200, resp.text
        assert resp.json()["application_id"] == app_id

    def test_cannot_verify_another_candidates_application(self, client: TestClient):
        _, app_id = self._setup(client)
        other_headers = _auth_headers(client, _unique_email("other"))
        resp = client.post(
            f"/applications/{app_id}/verify", headers=other_headers
        )
        assert resp.status_code == 403

    def test_verify_only_submitted_application(self, client: TestClient):
        recruiter_headers = _auth_headers(client, _unique_email("r2"), role="recruiter")
        resp = client.post(
            "/jobs/",
            json={"title": "J", "status": "draft"},
            headers=recruiter_headers,
        )
        job_id = resp.json()["id"]
        cand_headers = _auth_headers(client, _unique_email("c2"))
        draft = client.post(
            "/applications/draft", json={"job_id": job_id}, headers=cand_headers
        )
        app_id = draft.json()["id"]
        resp = client.post(f"/applications/{app_id}/verify", headers=cand_headers)
        assert resp.status_code == 409
