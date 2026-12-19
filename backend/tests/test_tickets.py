import pytest
from app.models.category import Category
from app.models.ticket import TicketPriority, TicketStatus
from app.models.user import UserRole
from tests.test_auth import register
from tests.test_users import create_admin, set_role


def setup_user(client, email, role, test_session_factory):
    resp = register(client, email)
    user_id = resp.json()["id"]
    set_role(client, user_id, role, test_session_factory)
    token = client.post(
        "/auth/login", data={"username": email, "password": "correct horse battery"}
    ).json()["access_token"]
    return user_id, {"Authorization": f"Bearer {token}"}


def setup_category(client, admin_headers, name="Hardware", is_active=True):
    resp = client.post(
        "/categories",
        headers=admin_headers,
        json={"name": name, "description": f"{name} category"},
    )
    cat_id = resp.json()["id"]
    if not is_active:
        client.patch(f"/categories/{cat_id}", headers=admin_headers, json={"is_active": False})
    return cat_id


def test_ticket_crud_and_ownership(client, test_session_factory):
    _admin_id, admin_headers = create_admin(client, "admin@example.com", test_session_factory)
    emp1_id, emp1_headers = setup_user(client, "emp1@example.com", UserRole.EMPLOYEE, test_session_factory)
    emp2_id, emp2_headers = setup_user(client, "emp2@example.com", UserRole.EMPLOYEE, test_session_factory)
    cat_id = setup_category(client, admin_headers, "Hardware")

    # Employee 1 creates a ticket
    create_resp = client.post(
        "/tickets",
        headers=emp1_headers,
        json={
            "title": "Laptop broken",
            "description": "Screen is cracked",
            "category_id": cat_id,
            "priority": "high",
        },
    )
    assert create_resp.status_code == 201
    ticket = create_resp.json()
    assert ticket["title"] == "Laptop broken"
    assert ticket["status"] == "open"
    assert ticket["priority"] == "high"
    assert ticket["created_by"] == emp1_id
    assert ticket["assigned_to"] is None
    ticket_id = ticket["id"]

    # Employee 1 can read their ticket
    get_resp = client.get(f"/tickets/{ticket_id}", headers=emp1_headers)
    assert get_resp.status_code == 200

    # Employee 2 CANNOT read Employee 1's ticket
    assert client.get(f"/tickets/{ticket_id}", headers=emp2_headers).status_code == 403

    # Employee 1 can edit their open ticket
    patch_resp = client.patch(
        f"/tickets/{ticket_id}",
        headers=emp1_headers,
        json={"title": "Laptop screen shattered"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["title"] == "Laptop screen shattered"

    # Employee 2 CANNOT edit Employee 1's ticket
    assert client.patch(
        f"/tickets/{ticket_id}",
        headers=emp2_headers,
        json={"title": "Hacked title"},
    ).status_code == 403

    # Employee 1 cannot change status or assignment
    assert client.patch(
        f"/tickets/{ticket_id}",
        headers=emp1_headers,
        json={"status": "in_progress"},
    ).status_code == 403

    assert client.patch(
        f"/tickets/{ticket_id}",
        headers=emp1_headers,
        json={"assigned_to": emp1_id},
    ).status_code == 403

    # Employee 1 deletes their open ticket
    del_resp = client.delete(f"/tickets/{ticket_id}", headers=emp1_headers)
    assert del_resp.status_code == 204
    assert client.get(f"/tickets/{ticket_id}", headers=emp1_headers).status_code == 404


def test_cannot_use_inactive_or_nonexistent_category(client, test_session_factory):
    _admin_id, admin_headers = create_admin(client, "admin@example.com", test_session_factory)
    _emp_id, emp_headers = setup_user(client, "emp@example.com", UserRole.EMPLOYEE, test_session_factory)
    active_cat_id = setup_category(client, admin_headers, "ActiveCat", is_active=True)
    inactive_cat_id = setup_category(client, admin_headers, "InactiveCat", is_active=False)

    # Inactive category rejected on create
    resp = client.post(
        "/tickets",
        headers=emp_headers,
        json={
            "title": "Problem",
            "description": "Details",
            "category_id": inactive_cat_id,
        },
    )
    assert resp.status_code == 400
    assert "inactive category" in resp.json()["detail"].lower()

    # Nonexistent category rejected on create
    resp = client.post(
        "/tickets",
        headers=emp_headers,
        json={
            "title": "Problem",
            "description": "Details",
            "category_id": 999999,
        },
    )
    assert resp.status_code == 400

    # Create with active category
    ticket = client.post(
        "/tickets",
        headers=emp_headers,
        json={
            "title": "Problem",
            "description": "Details",
            "category_id": active_cat_id,
        },
    ).json()

    # Cannot update to inactive category
    resp = client.patch(
        f"/tickets/{ticket['id']}",
        headers=emp_headers,
        json={"category_id": inactive_cat_id},
    )
    assert resp.status_code == 400


def test_status_workflow_and_employee_edit_restrictions(client, test_session_factory):
    _admin_id, admin_headers = create_admin(client, "admin@example.com", test_session_factory)
    emp_id, emp_headers = setup_user(client, "emp@example.com", UserRole.EMPLOYEE, test_session_factory)
    it_id, it_headers = setup_user(client, "it@example.com", UserRole.IT_SUPPORT, test_session_factory)
    cat_id = setup_category(client, admin_headers, "Hardware")

    ticket = client.post(
        "/tickets",
        headers=emp_headers,
        json={"title": "Keyboard issue", "description": "Keys stuck", "category_id": cat_id},
    ).json()
    ticket_id = ticket["id"]

    # Assign to IT Support by admin
    assign_resp = client.patch(
        f"/tickets/{ticket_id}",
        headers=admin_headers,
        json={"assigned_to": it_id},
    )
    assert assign_resp.status_code == 200
    assert assign_resp.json()["assigned_to"] == it_id

    # Invalid status jump: Open -> Resolved
    bad_transition = client.patch(
        f"/tickets/{ticket_id}",
        headers=it_headers,
        json={"status": "resolved"},
    )
    assert bad_transition.status_code == 400
    assert "invalid status transition" in bad_transition.json()["detail"].lower()

    # Valid: Open -> In Progress
    step1 = client.patch(
        f"/tickets/{ticket_id}",
        headers=it_headers,
        json={"status": "in_progress"},
    )
    assert step1.status_code == 200
    assert step1.json()["status"] == "in_progress"

    # Now that it's in_progress, employee CANNOT edit or delete it
    assert client.patch(
        f"/tickets/{ticket_id}",
        headers=emp_headers,
        json={"title": "New title"},
    ).status_code == 403

    assert client.delete(
        f"/tickets/{ticket_id}",
        headers=emp_headers,
    ).status_code == 403

    # Invalid backwards transition: In Progress -> Open
    assert client.patch(
        f"/tickets/{ticket_id}",
        headers=it_headers,
        json={"status": "open"},
    ).status_code == 400

    # Valid: In Progress -> Resolved
    step2 = client.patch(
        f"/tickets/{ticket_id}",
        headers=it_headers,
        json={"status": "resolved"},
    )
    assert step2.status_code == 200
    assert step2.json()["status"] == "resolved"

    # Valid: Resolved -> Closed
    step3 = client.patch(
        f"/tickets/{ticket_id}",
        headers=admin_headers,
        json={"status": "closed"},
    )
    assert step3.status_code == 200
    assert step3.json()["status"] == "closed"

    # Closed cannot transition to anything
    assert client.patch(
        f"/tickets/{ticket_id}",
        headers=admin_headers,
        json={"status": "open"},
    ).status_code == 400


def test_assignment_validation(client, test_session_factory):
    _admin_id, admin_headers = create_admin(client, "admin@example.com", test_session_factory)
    emp_id, emp_headers = setup_user(client, "emp@example.com", UserRole.EMPLOYEE, test_session_factory)
    it_id, it_headers = setup_user(client, "it@example.com", UserRole.IT_SUPPORT, test_session_factory)
    cat_id = setup_category(client, admin_headers, "Software")

    ticket = client.post(
        "/tickets",
        headers=emp_headers,
        json={"title": "App error", "description": "Crash on launch", "category_id": cat_id},
    ).json()
    ticket_id = ticket["id"]

    # IT Support cannot reassign tickets
    assert client.patch(
        f"/tickets/{ticket_id}",
        headers=it_headers,
        json={"assigned_to": it_id},
    ).status_code == 403

    # Admin cannot assign to an Employee
    resp_emp = client.patch(
        f"/tickets/{ticket_id}",
        headers=admin_headers,
        json={"assigned_to": emp_id},
    )
    assert resp_emp.status_code == 400
    assert "only be assigned to it support" in resp_emp.json()["detail"].lower()

    # Deactivate IT support user
    client.patch(f"/users/{it_id}/status", headers=admin_headers, json={"is_active": False})

    # Admin cannot assign to inactive IT Support
    resp_inactive = client.patch(
        f"/tickets/{ticket_id}",
        headers=admin_headers,
        json={"assigned_to": it_id},
    )
    assert resp_inactive.status_code == 400
    assert "inactive personnel" in resp_inactive.json()["detail"].lower()


def test_ticket_listing_search_filtering_and_pagination(client, test_session_factory):
    _admin_id, admin_headers = create_admin(client, "admin@example.com", test_session_factory)
    emp1_id, emp1_headers = setup_user(client, "emp1@example.com", UserRole.EMPLOYEE, test_session_factory)
    emp2_id, emp2_headers = setup_user(client, "emp2@example.com", UserRole.EMPLOYEE, test_session_factory)
    it_id, it_headers = setup_user(client, "it@example.com", UserRole.IT_SUPPORT, test_session_factory)

    cat_hw = setup_category(client, admin_headers, "Hardware")
    cat_sw = setup_category(client, admin_headers, "Software")

    # Create 3 tickets for emp1
    t1 = client.post(
        "/tickets",
        headers=emp1_headers,
        json={"title": "Printer broken", "description": "Jam in tray 2", "category_id": cat_hw, "priority": "low"},
    ).json()
    t2 = client.post(
        "/tickets",
        headers=emp1_headers,
        json={"title": "Monitor flickering", "description": "HDMI port loose", "category_id": cat_hw, "priority": "urgent"},
    ).json()
    t3 = client.post(
        "/tickets",
        headers=emp1_headers,
        json={"title": "Photoshop license", "description": "Need serial key", "category_id": cat_sw, "priority": "medium"},
    ).json()

    # Create 1 ticket for emp2
    client.post(
        "/tickets",
        headers=emp2_headers,
        json={"title": "VPN connection fails", "description": "Auth error", "category_id": cat_sw, "priority": "high"},
    )

    # Assign t1 to IT support
    client.patch(f"/tickets/{t1['id']}", headers=admin_headers, json={"assigned_to": it_id})

    # Employee 1 only sees their 3 tickets
    emp1_list = client.get("/tickets", headers=emp1_headers)
    assert emp1_list.status_code == 200
    assert emp1_list.json()["total"] == 3

    # IT support only sees assigned tickets (1 ticket)
    it_list = client.get("/tickets", headers=it_headers)
    assert it_list.status_code == 200
    assert it_list.json()["total"] == 1
    assert it_list.json()["items"][0]["id"] == t1["id"]

    # Admin sees all 4 tickets
    admin_list = client.get("/tickets", headers=admin_headers)
    assert admin_list.status_code == 200
    assert admin_list.json()["total"] == 4

    # Search filter
    search_resp = client.get("/tickets?search=printer", headers=admin_headers)
    assert search_resp.json()["total"] == 1
    assert search_resp.json()["items"][0]["title"] == "Printer broken"

    # Category filter
    cat_resp = client.get(f"/tickets?category_id={cat_sw}", headers=admin_headers)
    assert cat_resp.json()["total"] == 2

    # Priority filter
    priority_resp = client.get("/tickets?priority=urgent", headers=admin_headers)
    assert priority_resp.json()["total"] == 1
    assert priority_resp.json()["items"][0]["id"] == t2["id"]

    # Pagination
    page_resp = client.get("/tickets?page=1&page_size=2", headers=admin_headers)
    assert len(page_resp.json()["items"]) == 2
    assert page_resp.json()["total"] == 4
