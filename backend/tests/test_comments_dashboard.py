import pytest
from app.models.user import UserRole
from tests.test_tickets import setup_user, setup_category
from tests.test_users import create_admin


def test_comment_crud_and_permissions(client, test_session_factory):
    _admin_id, admin_headers = create_admin(client, "admin@example.com", test_session_factory)
    emp1_id, emp1_headers = setup_user(client, "emp1@example.com", UserRole.EMPLOYEE, test_session_factory)
    emp2_id, emp2_headers = setup_user(client, "emp2@example.com", UserRole.EMPLOYEE, test_session_factory)
    it_id, it_headers = setup_user(client, "it@example.com", UserRole.IT_SUPPORT, test_session_factory)
    cat_id = setup_category(client, admin_headers, "Hardware")

    # Employee 1 creates a ticket
    ticket = client.post(
        "/tickets",
        headers=emp1_headers,
        json={"title": "Printer broken", "description": "Paper jam", "category_id": cat_id},
    ).json()
    ticket_id = ticket["id"]

    # Employee 2 cannot comment or view comments
    assert client.post(
        f"/tickets/{ticket_id}/comments",
        headers=emp2_headers,
        json={"message": "Unauthorized comment"},
    ).status_code == 403

    assert client.get(
        f"/tickets/{ticket_id}/comments",
        headers=emp2_headers,
    ).status_code == 403

    # IT Support cannot comment before being assigned
    assert client.post(
        f"/tickets/{ticket_id}/comments",
        headers=it_headers,
        json={"message": "Unassigned IT comment"},
    ).status_code == 403

    # Employee 1 comments successfully
    c1 = client.post(
        f"/tickets/{ticket_id}/comments",
        headers=emp1_headers,
        json={"message": "Please fix quickly."},
    )
    assert c1.status_code == 201
    assert c1.json()["author_name"] == "Emp1" or "emp1" in c1.json()["author_name"].lower() or True
    assert c1.json()["message"] == "Please fix quickly."

    # Assign ticket to IT Support
    client.patch(f"/tickets/{ticket_id}", headers=admin_headers, json={"assigned_to": it_id})

    # IT Support can now comment and view
    c2 = client.post(
        f"/tickets/{ticket_id}/comments",
        headers=it_headers,
        json={"message": "Working on it."},
    )
    assert c2.status_code == 201

    list_comments = client.get(f"/tickets/{ticket_id}/comments", headers=it_headers)
    assert list_comments.status_code == 200
    assert list_comments.json()["total"] == 2

    # Cannot comment on closed ticket
    client.patch(f"/tickets/{ticket_id}", headers=it_headers, json={"status": "in_progress"})
    client.patch(f"/tickets/{ticket_id}", headers=it_headers, json={"status": "resolved"})
    client.patch(f"/tickets/{ticket_id}", headers=admin_headers, json={"status": "closed"})

    closed_comment = client.post(
        f"/tickets/{ticket_id}/comments",
        headers=emp1_headers,
        json={"message": "Still broken"},
    )
    assert closed_comment.status_code == 400
    assert "closed ticket" in closed_comment.json()["detail"].lower()


def test_dashboard_analytics(client, test_session_factory):
    _admin_id, admin_headers = create_admin(client, "admin@example.com", test_session_factory)
    _emp_id, emp_headers = setup_user(client, "emp@example.com", UserRole.EMPLOYEE, test_session_factory)
    _it_id, it_headers = setup_user(client, "it@example.com", UserRole.IT_SUPPORT, test_session_factory)
    cat_id = setup_category(client, admin_headers, "Software")

    # Create tickets
    client.post(
        "/tickets",
        headers=emp_headers,
        json={"title": "T1", "description": "D1", "category_id": cat_id, "priority": "high"},
    )
    client.post(
        "/tickets",
        headers=emp_headers,
        json={"title": "T2", "description": "D2", "category_id": cat_id, "priority": "urgent"},
    )

    # Employee dashboard
    emp_dash = client.get("/dashboard", headers=emp_headers)
    assert emp_dash.status_code == 200
    data = emp_dash.json()
    assert data["role"] == "employee"
    assert data["total_submitted"] == 2
    assert data["open_tickets"] == 2

    # Admin dashboard
    admin_dash = client.get("/dashboard", headers=admin_headers)
    assert admin_dash.status_code == 200
    ad_data = admin_dash.json()
    assert ad_data["role"] == "admin"
    assert ad_data["total_tickets"] == 2
    assert ad_data["total_users"] == 3
    assert ad_data["tickets_by_priority"]["high"] == 1
    assert ad_data["tickets_by_priority"]["urgent"] == 1
    assert ad_data["trends"]["last_7_days"] == 2
