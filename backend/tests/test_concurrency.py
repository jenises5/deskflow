import pytest
import threading
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.models.user import User, UserRole
from app.core.config import settings
from app.routers.users import _ensure_another_active_admin
from fastapi import HTTPException


@pytest.fixture
def test_db_session():
    """Create an isolated test database session with proper teardown."""
    test_db_url = settings.DATABASE_URL.replace("deskflow_db", "deskflow_test")
    engine = create_engine(test_db_url)
    SessionLocal = sessionmaker(bind=engine)
    session = SessionLocal()
    # Clear tables before test for isolation
    session.query(User).delete()
    session.commit()
    yield session
    # Properly close session with rollback to avoid PendingRollbackError
    session.rollback()
    session.close()
    # Use direct engine disposal for clean state
    engine.dispose()


def test_concurrent_admin_creation(test_db_session):
    def create_user():
        engine = test_db_session.get_bind()
        session = sessionmaker(bind=engine)()
        try:
            admin = User(
                full_name="Admin",
                email="admin@example.com",
                password_hash="hash",
                role=UserRole.ADMIN,
                is_active=True
            )
            session.add(admin)
            session.commit()
        except Exception:
            session.rollback()
        finally:
            session.close()

    t1 = threading.Thread(target=create_user)
    t2 = threading.Thread(target=create_user)
    t1.start()
    t2.start()
    t1.join()
    t2.join()

    # Verify only one admin was created (concurrent protection works)
    count = test_db_session.query(User).filter(User.role == UserRole.ADMIN).count()
    assert count == 1


def test_concurrent_duplicate_email_registration(test_db_session):
    def register():
        engine = test_db_session.get_bind()
        session = sessionmaker(bind=engine)()
        try:
            user = User(
                full_name="User",
                email="duplicate@example.com",
                password_hash="hash",
                role=UserRole.EMPLOYEE,
                is_active=True
            )
            session.add(user)
            session.commit()
        except Exception:
            session.rollback()
        finally:
            session.close()

    t1 = threading.Thread(target=register)
    t2 = threading.Thread(target=register)
    t1.start()
    t2.start()
    t1.join()
    t2.join()

    # Verify only one unique email exists
    count = test_db_session.query(User).filter(User.email == "duplicate@example.com").count()
    assert count == 1


def test_concurrent_last_active_admin_demotion(test_db_session):
    engine = test_db_session.get_bind()

    # Clear any existing admins
    test_db_session.query(User).filter(User.role == UserRole.ADMIN).delete()
    test_db_session.commit()

    # Create 2 admins
    admin1 = User(full_name="Admin 1", email="admin1@example.com", password_hash="hash", role=UserRole.ADMIN, is_active=True)
    admin2 = User(full_name="Admin 2", email="admin2@example.com", password_hash="hash", role=UserRole.ADMIN, is_active=True)
    test_db_session.add_all([admin1, admin2])
    test_db_session.commit()

    admin1_id = admin1.id
    admin2_id = admin2.id

    results = []

    def demote_admin(admin_id):
        session = sessionmaker(bind=engine)()
        try:
            user = session.get(User, admin_id)
            _ensure_another_active_admin(session, user)
            user.role = UserRole.EMPLOYEE
            session.commit()
            results.append("SUCCESS")
        except HTTPException as e:
            session.rollback()
            results.append(f"HTTPException: {e.detail}")
        except Exception as e:
            session.rollback()
            results.append(f"Exception: {e}")
        finally:
            session.close()

    t1 = threading.Thread(target=demote_admin, args=(admin1_id,))
    t2 = threading.Thread(target=demote_admin, args=(admin2_id,))

    t1.start()
    t2.start()
    t1.join()
    t2.join()

    # One should succeed, one should fail due to last active admin protection
    assert results.count("SUCCESS") == 1
    assert any("last active administrator" in r for r in results)

    # Check database state: exactly 1 admin remains active
    session = sessionmaker(bind=engine)()
    active_admins = session.query(User).filter(User.role == UserRole.ADMIN, User.is_active.is_(True)).count()
    session.close()
    assert active_admins == 1
