import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.database import Base
from app.core.config import settings

def test_postgresql_connection():
    # Construct a test URL by replacing the db name
    test_db_url = settings.DATABASE_URL.replace("deskflow_db", "deskflow_test")
    engine = create_engine(test_db_url)

    try:
        connection = engine.connect()
        connection.close()
        print("\nSuccessfully connected to test database!")
    except Exception as e:
        pytest.fail(f"Could not connect to test database: {e}")

def test_migration_application():
    test_db_url = settings.DATABASE_URL.replace("deskflow_db", "deskflow_test")
    engine = create_engine(test_db_url)

    # Try creating tables
    Base.metadata.create_all(bind=engine)

    # Verify tables exist
    from sqlalchemy import inspect
    inspector = inspect(engine)
    tables = inspector.get_table_names()
    assert "users" in tables
    assert "categories" in tables
    assert "tickets" in tables
    assert "comments" in tables
    print("\nSuccessfully verified schema application!")
