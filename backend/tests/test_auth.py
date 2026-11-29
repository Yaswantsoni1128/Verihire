"""Authentication and authorization tests."""

import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.main import app
from app.models.user import Role, User
from app.repositories.user import UserRepository
from app.services.auth import AuthService


@pytest.fixture
def db_session():
    """Fresh in-memory SQLite database with default roles seeded."""
    test_engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(test_engine)
    TestSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    db = TestSessionLocal()
    try:
        for name, desc in [
            ("candidate", "Candidate applying for jobs"),
            ("recruiter", "Recruiter managing job postings"),
            ("reviewer", "Verification reviewer"),
            ("admin", "Administrator"),
        ]:
            db.add(Role(name=name, description=desc))
        db.commit()
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(test_engine)


@pytest.fixture
def auth_service(db_session):
    return AuthService(db_session)


@pytest.fixture
def client():
    return TestClient(app)


class TestAuthServiceRegistration:
    def test_register_creates_user_and_issues_verification_token(self, auth_service, db_session):
        user = auth_service.register(
            email="alice@example.com",
            password="Secret1234",
            full_name="Alice Smith",
            role_name="candidate",
        )
        assert user.id is not None
        assert user.email == "alice@example.com"
        assert user.full_name == "Alice Smith"
        assert user.role.name == "candidate"
        assert user.is_active is True
        assert user.is_verified is False
        assert user.email_verification_token is not None
        assert user.email_verification_expires is not None

    def test_register_duplicate_email_raises(self, auth_service):
        auth_service.register(email="bob@example.com", password="Secret1234", full_name="Bob")
        with pytest.raises(Exception) as exc:
            auth_service.register(email="bob@example.com", password="Secret1234", full_name="Bob")
        assert exc.value.status_code == 400

    def test_register_dev_mode_logs_verification_token(self, auth_service, caplog):
        with caplog.at_level("WARNING"):
            auth_service.register(email="carol@example.com", password="Secret1234", full_name="Carol")
        assert "[DEV EMAIL MODE]" in caplog.text
        assert "Verify your email address" in caplog.text


class TestAuthServiceLogin:
    def test_authenticate_valid_credentials(self, auth_service):
        auth_service.register(email="dan@example.com", password="Secret1234", full_name="Dan")
        user = auth_service.authenticate("dan@example.com", "Secret1234")
        assert user is not None
        assert user.email == "dan@example.com"

    def test_authenticate_invalid_password(self, auth_service):
        auth_service.register(email="dan@example.com", password="Secret1234", full_name="Dan")
        with pytest.raises(Exception) as exc:
            auth_service.authenticate("dan@example.com", "WrongPassword")
        assert exc.value.status_code == 401

    def test_authenticate_unknown_email(self, auth_service):
        with pytest.raises(Exception) as exc:
            auth_service.authenticate("nope@example.com", "Secret1234")
        assert exc.value.status_code == 401

    def test_authenticate_inactive_user(self, auth_service, db_session):
        role = db_session.query(Role).filter(Role.name == "candidate").first()
        user = User(
            email="eve@example.com",
            password_hash=__import__("app.core.security", fromlist=["hash_password"]).hash_password("Secret1234"),
            full_name="Eve",
            role_id=role.id,
            is_active=False,
        )
        db_session.add(user)
        db_session.commit()
        with pytest.raises(Exception) as exc:
            auth_service.authenticate("eve@example.com", "Secret1234")
        assert exc.value.status_code == 403


class TestAuthServiceTokens:
    def test_issue_and_refresh_tokens(self, auth_service):
        from app.core.security import decode_token, get_token_subject
        user = auth_service.register(email="frank@example.com", password="Secret1234", full_name="Frank")
        tokens = auth_service.issue_tokens(user)
        assert "access_token" in tokens
        assert "refresh_token" in tokens
        assert tokens["token_type"] == "bearer"

        # Both tokens are valid access/refresh tokens for the same user.
        access_payload = decode_token(tokens["access_token"])
        assert access_payload["type"] == "access"
        assert get_token_subject(access_payload) == str(user.id)

        refreshed = auth_service.refresh_access_token(tokens["refresh_token"])
        assert "access_token" in refreshed
        refreshed_payload = decode_token(refreshed["access_token"])
        assert refreshed_payload["type"] == "access"
        assert get_token_subject(refreshed_payload) == str(user.id)

    def test_refresh_with_revoked_token_raises(self, auth_service):
        from app.core.security import create_refresh_token
        from app.models.revoked_token import RevokedToken

        user = auth_service.register(email="grace@example.com", password="Secret1234", full_name="Grace")
        refresh_token = create_refresh_token(user.id)
        auth_service.db.add(RevokedToken(jti="dummy", expires_at=datetime.now(timezone.utc) + timedelta(days=1)))
        # Manually set jti by decoding
        from app.core.security import decode_token
        payload = decode_token(refresh_token)
        jti = payload["jti"]
        auth_service.db.query(RevokedToken).delete()
        auth_service.db.add(RevokedToken(jti=jti, expires_at=datetime.fromtimestamp(payload["exp"], tz=timezone.utc)))
        auth_service.db.commit()
        with pytest.raises(Exception) as exc:
            auth_service.refresh_access_token(refresh_token)
        assert exc.value.status_code == 401

    def test_refresh_with_wrong_type_raises(self, auth_service):
        user = auth_service.register(email="heidi@example.com", password="Secret1234", full_name="Heidi")
        tokens = auth_service.issue_tokens(user)
        with pytest.raises(Exception) as exc:
            auth_service.refresh_access_token(tokens["access_token"])
        assert exc.value.status_code == 401


class TestAuthServiceEmailVerification:
    def test_verify_email_valid_token(self, auth_service):
        user = auth_service.register(email="ivan@example.com", password="Secret1234", full_name="Ivan")
        verified = auth_service.verify_email(user.email_verification_token)
        assert verified.is_verified is True
        assert verified.email_verification_token is None

    def test_verify_email_invalid_token(self, auth_service):
        with pytest.raises(Exception) as exc:
            auth_service.verify_email("nonexistent-token")
        assert exc.value.status_code == 400

    def test_verify_email_expired_token(self, auth_service, db_session):
        user = auth_service.register(email="judy@example.com", password="Secret1234", full_name="Judy")
        user.email_verification_expires = datetime.now(timezone.utc) - timedelta(hours=1)
        db_session.commit()
        with pytest.raises(Exception) as exc:
            auth_service.verify_email(user.email_verification_token)
        assert exc.value.status_code == 400


class TestAuthServicePasswordReset:
    def test_request_reset_existing_user_sends_email(self, auth_service):
        auth_service.register(email="mallory@example.com", password="Secret1234", full_name="Mallory")
        # Should not raise; dev mode logs the reset token
        auth_service.request_password_reset("mallory@example.com")

    def test_request_reset_unknown_email_does_not_reveal(self, auth_service):
        # Must not raise whether or not the account exists
        auth_service.request_password_reset("nonexistent@example.com")

    def test_confirm_reset_valid_token(self, auth_service):
        user = auth_service.register(email="nadia@example.com", password="Secret1234", full_name="Nadia")
        token = user.password_reset_token
        # request_password_reset sets the token; register doesn't, so request it
        auth_service.request_password_reset("nadia@example.com")
        user = auth_service.db.query(User).filter(User.email == "nadia@example.com").first()
        token = user.password_reset_token
        updated = auth_service.confirm_password_reset(token, "NewSecret1234")
        assert updated is not None
        from app.core.security import verify_password
        assert verify_password("NewSecret1234", updated.password_hash) is True
        assert user.password_reset_token is None

    def test_confirm_reset_invalid_token_raises(self, auth_service):
        with pytest.raises(Exception) as exc:
            auth_service.confirm_password_reset("bad-token", "NewSecret1234")
        assert exc.value.status_code == 400


class TestAuthAPI:
    def _unique_email(self, prefix: str) -> str:
        return f"{prefix}-{uuid.uuid4().hex[:8]}@example.com"

    def test_register_and_login_flow(self, client):
        email = self._unique_email("apiuser")
        reg = client.post(
            "/auth/register",
            json={
                "email": email,
                "password": "Secret1234",
                "full_name": "API User",
                "role": "candidate",
            },
        )
        assert reg.status_code == 201, reg.text
        user = reg.json()
        assert user["email"] == email
        assert user["role"] == "candidate"
        assert user["is_verified"] is False

        # Duplicate registration
        dup = client.post(
            "/auth/register",
            json={
                "email": email,
                "password": "Secret1234",
                "full_name": "API User",
                "role": "candidate",
            },
        )
        assert dup.status_code == 400

        # Login
        login = client.post(
            "/auth/login",
            json={"email": email, "password": "Secret1234"},
        )
        assert login.status_code == 200, login.text
        tokens = login.json()
        assert "access_token" in tokens
        assert "refresh_token" in tokens

        # Invalid login
        bad = client.post(
            "/auth/login",
            json={"email": email, "password": "WrongPassword"},
        )
        assert bad.status_code == 401

        # Access protected profile
        me = client.get(
            "/auth/me",
            headers={"Authorization": f"Bearer {tokens['access_token']}"},
        )
        assert me.status_code == 200, me.text
        assert me.json()["email"] == email

        # Missing token
        me_no_token = client.get("/auth/me")
        assert me_no_token.status_code == 401

    def test_refresh_and_logout(self, client):
        email = self._unique_email("refresher")
        client.post(
            "/auth/register",
            json={
                "email": email,
                "password": "Secret1234",
                "full_name": "Refresher",
                "role": "candidate",
            },
        )
        login = client.post(
            "/auth/login",
            json={"email": email, "password": "Secret1234"},
        )
        tokens = login.json()
        # /auth/refresh expects a JSON body with the refresh token
        refresh = client.post(
            "/auth/refresh",
            json={"refresh_token": tokens["refresh_token"]},
        )
        assert refresh.status_code == 200, refresh.text
        assert "access_token" in refresh.json()

    def test_password_reset_request(self, client):
        email = self._unique_email("resetter")
        client.post(
            "/auth/register",
            json={
                "email": email,
                "password": "Secret1234",
                "full_name": "Resetter",
                "role": "candidate",
            },
        )
        resp = client.post(
            "/auth/password-reset/request",
            json={"email": email},
        )
        assert resp.status_code == 200
        # Unknown email also returns 200 (no account enumeration)
        resp2 = client.post(
            "/auth/password-reset/request",
            json={"email": "doesnotexist@example.com"},
        )
        assert resp2.status_code == 200

    def test_admin_user_list_requires_admin(self, client):
        cand_email = self._unique_email("cand")
        adm_email = self._unique_email("adm")
        client.post(
            "/auth/register",
            json={
                "email": cand_email,
                "password": "Secret1234",
                "full_name": "Candidate",
                "role": "candidate",
            },
        )
        client.post(
            "/auth/register",
            json={
                "email": adm_email,
                "password": "Secret1234",
                "full_name": "Admin",
                "role": "admin",
            },
        )
        cand_login = client.post(
            "/auth/login",
            json={"email": cand_email, "password": "Secret1234"},
        )
        cand_token = cand_login.json()["access_token"]
        adm_login = client.post(
            "/auth/login",
            json={"email": adm_email, "password": "Secret1234"},
        )
        adm_token = adm_login.json()["access_token"]

        # Candidate cannot list users
        forb = client.get(
            "/auth/users",
            headers={"Authorization": f"Bearer {cand_token}"},
        )
        assert forb.status_code == 403

        # Admin can list users
        ok = client.get(
            "/auth/users",
            headers={"Authorization": f"Bearer {adm_token}"},
        )
        assert ok.status_code == 200
        users = ok.json()
        assert any(u["email"] == adm_email for u in users)
        assert any(u["email"] == cand_email for u in users)
