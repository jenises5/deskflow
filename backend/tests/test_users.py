from app.core.security import verify_password
from app.models.user import User, UserRole


PASSWORD = "correct horse battery"


def register(client, email):
    return client.post(
        "/auth/register",
        json={"full_name": "Example User", "email": email, "password": PASSWORD},
    )


def set_role(client, user_id, role, test_session_factory):
    with test_session_factory() as db:
        user = db.get(User, user_id)
        user.role = role
        db.commit()


def create_admin(client, email, test_session_factory):
    response = register(client, email)
    assert response.status_code == 201
    set_role(client, response.json()["id"], UserRole.ADMIN, test_session_factory)
    login = client.post("/auth/login", data={"username": email, "password": PASSWORD})
    assert login.status_code == 200
    return response.json()["id"], {
        "Authorization": f"Bearer {login.json()['access_token']}"
    }


def test_non_admin_cannot_list_or_manage_users(client):
    employee = register(client, "employee@example.com")
    token = client.post(
        "/auth/login",
        data={"username": "employee@example.com", "password": PASSWORD},
    ).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    assert client.get("/users", headers=headers).status_code == 403
    assert client.patch(
        f"/users/{employee.json()['id']}/role",
        headers=headers,
        json={"role": "it_support"},
    ).status_code == 403
    assert client.patch(
        f"/users/{employee.json()['id']}/status",
        headers=headers,
        json={"is_active": False},
    ).status_code == 403


def test_admin_user_listing_search_filters_and_pagination(
    client, test_session_factory
):
    _admin_id, headers = create_admin(
        client, "admin@example.com", test_session_factory
    )
    employee_a = register(client, "alba@example.com")
    employee_b = register(client, "bea@example.com")
    set_role(client, employee_b.json()["id"], UserRole.IT_SUPPORT, test_session_factory)

    first_page = client.get("/users?page=1&page_size=2", headers=headers)
    assert first_page.status_code == 200
    assert first_page.json()["total"] == 3
    assert len(first_page.json()["items"]) == 2

    search = client.get("/users?search=alba", headers=headers)
    assert search.status_code == 200
    assert [user["email"] for user in search.json()["items"]] == ["alba@example.com"]

    support = client.get("/users?role=it_support", headers=headers)
    assert [user["email"] for user in support.json()["items"]] == ["bea@example.com"]

    inactive = client.patch(
        f"/users/{employee_a.json()['id']}/status",
        headers=headers,
        json={"is_active": False},
    )
    assert inactive.status_code == 200
    filtered = client.get("/users?is_active=false", headers=headers)
    assert [user["email"] for user in filtered.json()["items"]] == [
        "alba@example.com"
    ]


def test_admin_can_assign_roles_and_activate_accounts(client, test_session_factory):
    _admin_id, headers = create_admin(
        client, "admin@example.com", test_session_factory
    )
    employee = register(client, "employee@example.com")
    user_id = employee.json()["id"]

    role = client.patch(
        f"/users/{user_id}/role", headers=headers, json={"role": "it_support"}
    )
    assert role.status_code == 200
    assert role.json()["role"] == "it_support"

    deactivated = client.patch(
        f"/users/{user_id}/status", headers=headers, json={"is_active": False}
    )
    assert deactivated.status_code == 200
    activated = client.patch(
        f"/users/{user_id}/status", headers=headers, json={"is_active": True}
    )
    assert activated.status_code == 200
    assert activated.json()["is_active"] is True


def test_last_active_admin_cannot_be_demoted_or_deactivated(client, test_session_factory):
    admin_id, headers = create_admin(client, "admin@example.com", test_session_factory)

    demote = client.patch(
        f"/users/{admin_id}/role", headers=headers, json={"role": "employee"}
    )
    deactivate = client.patch(
        f"/users/{admin_id}/status", headers=headers, json={"is_active": False}
    )

    assert demote.status_code == 409
    assert deactivate.status_code == 409


def test_admin_role_changes_preserve_one_active_admin(client, test_session_factory):
    admin_a_id, headers = create_admin(
        client, "admin-a@example.com", test_session_factory
    )
    admin_b_id, admin_b_headers = create_admin(
        client, "admin-b@example.com", test_session_factory
    )

    demote = client.patch(
        f"/users/{admin_a_id}/role", headers=headers, json={"role": "employee"}
    )
    deactivate_last = client.patch(
        f"/users/{admin_b_id}/status",
        headers=admin_b_headers,
        json={"is_active": False},
    )

    assert demote.status_code == 200
    assert deactivate_last.status_code == 409


def test_profile_updates_identity_and_password_without_changing_role(
    client, test_session_factory
):
    admin_id, headers = create_admin(
        client, "admin@example.com", test_session_factory
    )
    updated = client.patch(
        "/users/me",
        headers=headers,
        json={
            "full_name": "Admin User",
            "email": "new-admin@example.com",
            "current_password": PASSWORD,
            "new_password": "new correct horse battery",
        },
    )

    assert updated.status_code == 200
    assert updated.json()["full_name"] == "Admin User"
    assert updated.json()["email"] == "new-admin@example.com"
    assert updated.json()["role"] == "admin"
    assert "password_hash" not in updated.json()

    with test_session_factory() as db:
        user = db.get(User, admin_id)
        assert verify_password("new correct horse battery", user.password_hash)

    assert client.post(
        "/auth/login",
        data={"username": "new-admin@example.com", "password": "new correct horse battery"},
    ).status_code == 200


def test_profile_rejects_wrong_password_and_duplicate_email(client, test_session_factory):
    _admin_id, headers = create_admin(
        client, "admin@example.com", test_session_factory
    )
    register(client, "existing@example.com")

    wrong_password = client.patch(
        "/users/me",
        headers=headers,
        json={"current_password": "nope", "new_password": "long enough password"},
    )
    duplicate_email = client.patch(
        "/users/me", headers=headers, json={"email": "existing@example.com"}
    )

    assert wrong_password.status_code == 400
    assert duplicate_email.status_code == 409


def test_profile_validation_and_user_management_validation(client, test_session_factory):
    _admin_id, headers = create_admin(
        client, "admin@example.com", test_session_factory
    )
    user = register(client, "employee@example.com")
    user_id = user.json()["id"]

    assert client.patch("/users/me", headers=headers, json={}).status_code == 422
    assert client.patch(
        "/users/me", headers=headers, json={"full_name": "   "}
    ).status_code == 422
    assert client.patch(
        "/users/me", headers=headers, json={"new_password": "new password only"}
    ).status_code == 422
    assert client.patch(
        f"/users/{user_id}/role", headers=headers, json={"role": "root"}
    ).status_code == 422
    assert client.patch(
        f"/users/{user_id}/status", headers=headers, json={"is_active": "yes"}
    ).status_code == 422
    assert client.get("/users?page=0", headers=headers).status_code == 422
