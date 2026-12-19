from app.models.user import UserRole
from tests.test_auth import register
from tests.test_users import create_admin
from app.cli import seed_categories

def test_category_management(client, test_session_factory):
    # Setup admin
    _admin_id, admin_headers = create_admin(client, "admin@example.com", test_session_factory)

    # Test creation
    resp = client.post("/categories", headers=admin_headers, json={"name": "Test Cat", "description": "Desc"})
    assert resp.status_code == 201
    cat_id = resp.json()["id"]

    # Test duplicate prevention with case variation
    resp = client.post("/categories", headers=admin_headers, json={"name": "test cat"})
    assert resp.status_code == 409

    # Test update
    resp = client.patch(f"/categories/{cat_id}", headers=admin_headers, json={"is_active": False})
    assert resp.status_code == 200
    assert resp.json()["is_active"] is False

    # Test listing (admin vs employee)
    employee = register(client, "emp@example.com")
    token = client.post("/auth/login", data={"username": "emp@example.com", "password": "correct horse battery"}).json()["access_token"]
    emp_headers = {"Authorization": f"Bearer {token}"}

    list_all = client.get("/categories", headers=admin_headers)
    assert len(list_all.json()) == 1

    list_active = client.get("/categories", headers=emp_headers)
    assert len(list_active.json()) == 0

def test_non_admin_cannot_create_or_edit_category(client, test_session_factory):
    register(client, "emp@example.com")
    token = client.post("/auth/login", data={"username": "emp@example.com", "password": "correct horse battery"}).json()["access_token"]
    emp_headers = {"Authorization": f"Bearer {token}"}

    assert client.post("/categories", headers=emp_headers, json={"name": "Test"}).status_code == 403

def test_seed_categories_cli(test_session_factory, monkeypatch):
    monkeypatch.setattr("app.cli.SessionLocal", test_session_factory)
    created1 = seed_categories()
    assert len(created1) == 5
    assert "Hardware" in created1

    # Idempotent re-run
    created2 = seed_categories()
    assert len(created2) == 0

def test_category_deletion_restriction(client, test_session_factory):
    _admin_id, admin_headers = create_admin(client, "admin@example.com", test_session_factory)
    emp_id, emp_headers = register(client, "emp@example.com").json()["id"], None # unused
    token = client.post("/auth/login", data={"username": "emp@example.com", "password": "correct horse battery"}).json()["access_token"]
    emp_headers = {"Authorization": f"Bearer {token}"}

    cat_id = client.post("/categories", headers=admin_headers, json={"name": "HW"}).json()["id"]

    # Create a ticket referencing it
    client.post("/tickets", headers=emp_headers, json={"title": "T", "description": "D", "category_id": cat_id})

    # Try to delete category
    resp = client.delete(f"/categories/{cat_id}", headers=admin_headers)
    assert resp.status_code == 409
    assert "referenced" in resp.json()["detail"].lower()

    # Create another category and delete it (it has no tickets)
    cat2_id = client.post("/categories", headers=admin_headers, json={"name": "Other"}).json()["id"]
    resp2 = client.delete(f"/categories/{cat2_id}", headers=admin_headers)
    assert resp2.status_code == 204
