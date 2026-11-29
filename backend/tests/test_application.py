"""Application, document upload, and submission tests."""

import uuid
from datetime import datetime, timedelta, timezone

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


class TestApplicationFlow:
    def _setup_published_job(self, client: TestClient, headers: dict):
        resp = client.post(
            "/jobs/",
            json={
                "title": "Software Engineer",
                "organization": "Acme",
                "required_documents": '["id_proof", "marksheet_10"]',
                "application_deadline": (
                    datetime.now(timezone.utc) + timedelta(days=30)
                ).isoformat(),
                "status": "draft",
            },
            headers=headers,
        )
        assert resp.status_code == 201, resp.text
        job_id = resp.json()["id"]
        pub = client.post(f"/jobs/{job_id}/publish", headers=headers)
        assert pub.status_code == 200, pub.text
        return job_id

    def test_candidate_draft_and_submit_with_missing_docs_rejected(
        self, client: TestClient
    ):
        recruiter_headers = _auth_headers(client, _unique_email("r"), role="recruiter")
        job_id = self._setup_published_job(client, recruiter_headers)

        cand_headers = _auth_headers(client, _unique_email("c"))
        # Create draft
        draft = client.post(
            "/applications/draft",
            json={"job_id": job_id, "application_data": {"full_name": "John"}},
            headers=cand_headers,
        )
        assert draft.status_code == 201, draft.text
        app_id = draft.json()["id"]
        assert draft.json()["status"] == "DRAFT"

        # Submit without required docs -> 400
        submit = client.post(f"/applications/{app_id}/submit", headers=cand_headers)
        assert submit.status_code == 400, submit.text
        assert "missing" in submit.text.lower()

    def test_candidate_uploads_doc_and_submits(self, client: TestClient):
        recruiter_headers = _auth_headers(client, _unique_email("r2"), role="recruiter")
        job_id = self._setup_published_job(client, recruiter_headers)

        cand_headers = _auth_headers(client, _unique_email("c2"))
        draft = client.post(
            "/applications/draft",
            json={"job_id": job_id},
            headers=cand_headers,
        )
        app_id = draft.json()["id"]

        # Upload required document
        upload = client.post(
            f"/applications/{app_id}/documents",
            data={"category": "id_proof"},
            files={"file": ("id.png", _make_png(), "image/png")},
            headers=cand_headers,
        )
        assert upload.status_code == 201, upload.text
        doc = upload.json()
        assert doc["category"] == "id_proof"
        assert doc["status"] == "UPLOADED"

        # Upload unsupported format -> 400
        bad = client.post(
            f"/applications/{app_id}/documents",
            data={"category": "marksheet_10"},
            files={"file": ("malware.exe", b"MZ binary", "application/x-msdownload")},
            headers=cand_headers,
        )
        assert bad.status_code == 400

        # Upload second required doc
        client.post(
            f"/applications/{app_id}/documents",
            data={"category": "marksheet_10"},
            files={"file": ("marksheet.png", _make_png(), "image/png")},
            headers=cand_headers,
        )

        # Submit -> 200. Verification runs immediately. A blank image cannot
        # be read, so the application moves to manual review instead of
        # staying submitted.
        submit = client.post(f"/applications/{app_id}/submit", headers=cand_headers)
        assert submit.status_code == 200, submit.text
        assert submit.json()["submitted_at"] is not None
        assert submit.json()["status"] in {
            "SUBMITTED",
            "PROCESSING",
            "MANUAL_REVIEW",
            "ACTION_REQUIRED",
            "ELIGIBILITY_CHECK",
        }

    def test_candidate_isolation(self, client: TestClient):
        recruiter_headers = _auth_headers(client, _unique_email("r3"), role="recruiter")
        job_id = self._setup_published_job(client, recruiter_headers)

        cand_a_headers = _auth_headers(client, _unique_email("ca"))
        app_a = client.post(
            "/applications/draft",
            json={"job_id": job_id},
            headers=cand_a_headers,
        ).json()["id"]

        cand_b_headers = _auth_headers(client, _unique_email("cb"))
        # Candidate B cannot see Candidate A's application
        resp = client.get(f"/applications/{app_a}", headers=cand_b_headers)
        assert resp.status_code == 404

        # Candidate B's list does not include A's application
        resp = client.get("/applications/", headers=cand_b_headers)
        assert resp.status_code == 200
        ids = [a["id"] for a in resp.json()]
        assert app_a not in ids

    def test_recruiter_lists_applications_for_own_job(self, client: TestClient):
        recruiter_headers = _auth_headers(client, _unique_email("r4"), role="recruiter")
        job_id = self._setup_published_job(client, recruiter_headers)

        cand_headers = _auth_headers(client, _unique_email("c4"))
        client.post("/applications/draft", json={"job_id": job_id}, headers=cand_headers)

        resp = client.get(f"/applications/job/{job_id}", headers=recruiter_headers)
        assert resp.status_code == 200, resp.text
        assert len(resp.json()) == 1

        # Another recruiter cannot see applications for this job
        other_headers = _auth_headers(client, _unique_email("r5"), role="recruiter")
        resp2 = client.get(f"/applications/job/{job_id}", headers=other_headers)
        assert resp2.status_code == 403

    def test_withdraw_application(self, client: TestClient):
        recruiter_headers = _auth_headers(client, _unique_email("r6"), role="recruiter")
        job_id = self._setup_published_job(client, recruiter_headers)

        cand_headers = _auth_headers(client, _unique_email("c6"))
        app = client.post(
            "/applications/draft", json={"job_id": job_id}, headers=cand_headers
        )
        app_id = app.json()["id"]

        resp = client.post(f"/applications/{app_id}/withdraw", headers=cand_headers)
        assert resp.status_code == 200, resp.text
        assert resp.json()["status"] == "WITHDRAWN"

    def test_document_download_owner_and_isolation(self, client: TestClient):
        recruiter_headers = _auth_headers(client, _unique_email("r7"), role="recruiter")
        job_id = self._setup_published_job(client, recruiter_headers)

        cand_headers = _auth_headers(client, _unique_email("c7"))
        app = client.post(
            "/applications/draft", json={"job_id": job_id}, headers=cand_headers
        )
        app_id = app.json()["id"]

        upload = client.post(
            f"/applications/{app_id}/documents",
            data={"category": "id_proof"},
            files={"file": ("id.png", _make_png(), "image/png")},
            headers=cand_headers,
        )
        storage_name = upload.json()["storage_name"]

        # Owner downloads
        resp = client.get(
            f"/applications/documents/serve/{storage_name}", headers=cand_headers
        )
        assert resp.status_code == 200, resp.text
        assert resp.content == _make_png()

        # Other candidate cannot download
        other_headers = _auth_headers(client, _unique_email("c8"))
        resp2 = client.get(
            f"/applications/documents/serve/{storage_name}", headers=other_headers
        )
        assert resp2.status_code == 403
