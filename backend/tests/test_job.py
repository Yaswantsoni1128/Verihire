"""Job posting and eligibility rule tests."""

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


class TestJobCRUD:
    def test_recruiter_can_create_job(self, client: TestClient):
        email = _unique_email("recruiter")
        _register(client, email, role="recruiter")
        token = _login(client, email).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        resp = client.post(
            "/jobs/",
            json={
                "title": "Software Engineer",
                "organization": "Acme Corp",
                "description": "Build great software",
                "min_education_level": "undergraduate",
                "min_marks_percentage": 60.0,
                "min_cgpa": 6.5,
                "backlog_allowed": False,
                "min_experience_years": 0,
                "recruitment_rounds": 2,
                "status": "draft",
                "eligibility_rules": [
                    {
                        "rule_id": "min_percentage",
                        "rule_type": "marks",
                        "field": "percentage",
                        "operator": "gte",
                        "required_value": "60",
                        "is_required": True,
                        "description": "Minimum 60% required",
                    },
                    {
                        "rule_id": "degree_required",
                        "rule_type": "education",
                        "field": "education_level",
                        "operator": "eq",
                        "required_value": "undergraduate",
                        "is_required": True,
                        "description": "Undergraduate degree required",
                    },
                ],
            },
            headers=headers,
        )
        assert resp.status_code == 201, resp.text
        data = resp.json()
        assert data["title"] == "Software Engineer"
        assert data["status"] == "draft"
        assert data["id"] is not None
        assert len(data["eligibility_rules"]) == 2
        assert data["eligibility_rules"][0]["rule_id"] == "min_percentage"

    def test_candidate_cannot_create_job(self, client: TestClient):
        email = _unique_email("cand")
        _register(client, email, role="candidate")
        token = _login(client, email).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        resp = client.post(
            "/jobs/",
            json={"title": "Software Engineer"},
            headers=headers,
        )
        assert resp.status_code == 403

    def test_list_jobs_published_visible_to_candidate(self, client: TestClient):
        recruiter_email = _unique_email("recruiter2")
        _register(client, recruiter_email, role="recruiter")
        recruiter_token = _login(client, recruiter_email).json()["access_token"]
        recruiter_headers = {"Authorization": f"Bearer {recruiter_token}"}

        # Create and publish a job
        create = client.post(
            "/jobs/",
            json={"title": "Published Role", "status": "draft"},
            headers=recruiter_headers,
        )
        job_id = create.json()["id"]
        client.post(f"/jobs/{job_id}/publish", headers=recruiter_headers)

        # Create a draft job (should NOT be visible to candidate)
        client.post(
            "/jobs/",
            json={"title": "Draft Role", "status": "draft"},
            headers=recruiter_headers,
        )

        candidate_email = _unique_email("cand2")
        _register(client, candidate_email, role="candidate")
        candidate_token = _login(client, candidate_email).json()["access_token"]
        candidate_headers = {"Authorization": f"Bearer {candidate_token}"}

        resp = client.get("/jobs/", headers=candidate_headers)
        assert resp.status_code == 200
        titles = [j["title"] for j in resp.json()]
        assert "Published Role" in titles
        assert "Draft Role" not in titles

    def test_recruiter_sees_own_jobs_including_drafts(self, client: TestClient):
        email = _unique_email("recruiter3")
        _register(client, email, role="recruiter")
        token = _login(client, email).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        client.post("/jobs/", json={"title": "Job A", "status": "draft"}, headers=headers)
        client.post("/jobs/", json={"title": "Job B", "status": "draft"}, headers=headers)

        resp = client.get("/jobs/", headers=headers)
        assert resp.status_code == 200
        titles = [j["title"] for j in resp.json()]
        assert "Job A" in titles
        assert "Job B" in titles

    def test_get_unpublished_job_forbidden_for_candidate(self, client: TestClient):
        email = _unique_email("recruiter4")
        _register(client, email, role="recruiter")
        token = _login(client, email).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        create = client.post(
            "/jobs/", json={"title": "Hidden", "status": "draft"}, headers=headers
        )
        job_id = create.json()["id"]

        candidate_email = _unique_email("cand3")
        _register(client, candidate_email, role="candidate")
        candidate_token = _login(client, candidate_email).json()["access_token"]
        candidate_headers = {"Authorization": f"Bearer {candidate_token}"}

        resp = client.get(f"/jobs/{job_id}", headers=candidate_headers)
        assert resp.status_code == 403

    def test_publish_job_flow(self, client: TestClient):
        email = _unique_email("recruiter5")
        _register(client, email, role="recruiter")
        token = _login(client, email).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        create = client.post("/jobs/", json={"title": "To Publish"}, headers=headers)
        job_id = create.json()["id"]
        assert create.json()["status"] == "draft"

        # Publish
        resp = client.post(f"/jobs/{job_id}/publish", headers=headers)
        assert resp.status_code == 200, resp.text
        assert resp.json()["status"] == "published"

        # Publish again -> conflict
        resp2 = client.post(f"/jobs/{job_id}/publish", headers=headers)
        assert resp2.status_code == 409

        # Candidate cannot publish
        candidate_email = _unique_email("cand4")
        _register(client, candidate_email, role="candidate")
        candidate_token = _login(client, candidate_email).json()["access_token"]
        candidate_headers = {"Authorization": f"Bearer {candidate_token}"}
        resp3 = client.post(f"/jobs/{job_id}/publish", headers=candidate_headers)
        assert resp3.status_code == 403

    def test_update_job_owner_only(self, client: TestClient):
        email = _unique_email("recruiter6")
        _register(client, email, role="recruiter")
        token = _login(client, email).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        create = client.post("/jobs/", json={"title": "Original"}, headers=headers)
        job_id = create.json()["id"]

        # Owner updates
        resp = client.patch(
            f"/jobs/{job_id}",
            json={"title": "Renamed", "status": "closed"},
            headers=headers,
        )
        assert resp.status_code == 200, resp.text
        assert resp.json()["title"] == "Renamed"
        assert resp.json()["status"] == "closed"

        # Invalid transition: closed -> draft not allowed
        resp2 = client.patch(
            f"/jobs/{job_id}",
            json={"status": "draft"},
            headers=headers,
        )
        assert resp2.status_code == 409

        # Other recruiter cannot update
        other_email = _unique_email("recruiter7")
        _register(client, other_email, role="recruiter")
        other_token = _login(client, other_email).json()["access_token"]
        other_headers = {"Authorization": f"Bearer {other_token}"}
        resp3 = client.patch(
            f"/jobs/{job_id}",
            json={"title": "Hacked"},
            headers=other_headers,
        )
        assert resp3.status_code == 403

    def test_delete_job(self, client: TestClient):
        email = _unique_email("recruiter8")
        _register(client, email, role="recruiter")
        token = _login(client, email).json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        draft = client.post("/jobs/", json={"title": "Deletable"}, headers=headers)
        draft_id = draft.json()["id"]

        published = client.post("/jobs/", json={"title": "Published"}, headers=headers)
        published_id = published.json()["id"]
        client.post(f"/jobs/{published_id}/publish", headers=headers)

        # Delete draft
        resp = client.delete(f"/jobs/{draft_id}", headers=headers)
        assert resp.status_code == 204

        # Delete published -> conflict
        resp2 = client.delete(f"/jobs/{published_id}", headers=headers)
        assert resp2.status_code == 409
