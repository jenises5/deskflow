from datetime import datetime, timedelta, timezone

import jwt

from app.core.config import settings
from app.core.security import ALGORITHM
from app.database import get_db
from app.models.user import User


def register(client, email="ada@example.com", **extra):
    return client.post(
        "/auth/register",
        json={
            "full_name": "Ada Lovelace",
            "email": email,
            "password": "correct horse battery",
            **extra,
        },
    )


def issue_token(user_id: int, *, expires_at: datetime | None = None) -> str:
    return jwt.encode(
        {
            "sub": str(user_id),
            "exp": expires_at or datetime.now(timezone.utc) + timedelta(minutes=5),
        },
        settings.JWT_SECRET,
        algorithm=ALGORITHM,
    )


def test_successful_employee_registration_and_password_exclusion(client):
    response = register(client)

    assert response.status_code == 201
    assert response.json()["role"] == "employee"
    assert "password_hash" not in response.json()
    assert "password" not in response.json()


def test_duplicate_email_rejected_with_different_casing(client):
    assert register(client).status_code == 201

    duplicate = register(client, email="ADA@EXAMPLE.COM")

    assert duplicate.status_code == 409


def test_registration_rejects_unauthorized_role_assignment(client):
    response = register(client, role="admin")

    assert response.status_code == 422
    assert client.post(
        "/auth/login",
        data={"username": "ada@example.com", "password": "correct horse battery"},
    ).status_code == 401


def test_successful_login_and_protected_current_user(client):
    register(client)

    login = client.post(
        "/auth/login",
        data={"username": "ADA@example.com", "password": "correct horse battery"},
    )

    assert login.status_code == 200
    token = login.json()["access_token"]
    assert login.json()["token_type"] == "bearer"

    current_user = client.get(
        "/auth/me", headers={"Authorization": f"Bearer {token}"}
    )
    assert current_user.status_code == 200
    assert current_user.json()["email"] == "ada@example.com"
    assert "password_hash" not in current_user.json()


def test_unsuccessful_login(client):
    register(client)

    wrong_password = client.post(
        "/auth/login",
        data={"username": "ada@example.com", "password": "wrong password"},
    )
    unknown_email = client.post(
        "/auth/login",
        data={"username": "nobody@example.com", "password": "wrong password"},
    )

    assert wrong_password.status_code == 401
    assert unknown_email.status_code == 401


def test_me_rejects_missing_invalid_and_expired_tokens(client):
    assert client.get("/auth/me").status_code == 401
    assert client.get(
        "/auth/me", headers={"Authorization": "Bearer invalid"}
    ).status_code == 401

    registered = register(client)
    user_id = registered.json()["id"]
    expired_token = issue_token(
        user_id, expires_at=datetime.now(timezone.utc) - timedelta(minutes=1)
    )
    expired = client.get(
        "/auth/me", headers={"Authorization": f"Bearer {expired_token}"}
    )

    assert expired.status_code == 401


def test_inactive_account_cannot_login_or_access_me(client):
    registered = register(client)
    db_generator = client.app.dependency_overrides[get_db]()
    db = next(db_generator)
    try:
        user = db.get(User, registered.json()["id"])
        user.is_active = False
        db.commit()
        token = issue_token(user.id)
    finally:
        db_generator.close()

    login = client.post(
        "/auth/login",
        data={"username": "ada@example.com", "password": "correct horse battery"},
    )
    current_user = client.get(
        "/auth/me", headers={"Authorization": f"Bearer {token}"}
    )

    assert login.status_code == 401
    assert current_user.status_code == 401
