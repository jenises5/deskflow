import argparse
from getpass import getpass

from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.core.security import hash_password
from app.database import SessionLocal
from app.models.user import User, UserRole
from app.models.category import Category

DEFAULT_CATEGORIES = [
    ("Hardware", "Hardware-related issues and requests"),
    ("Software", "Software installations, bugs, and requests"),
    ("Network", "Network connectivity, VPN, and wifi issues"),
    ("Account Access", "Account unlock, password reset, and permission requests"),
    ("Other", "General IT support requests"),
]


def seed_categories() -> list[str]:
    created = []
    with SessionLocal() as db:
        for name, description in DEFAULT_CATEGORIES:
            existing = db.scalar(
                select(Category).where(func.lower(Category.name) == name.lower())
            )
            if existing is None:
                category = Category(name=name, description=description, is_active=True)
                db.add(category)
                created.append(name)
        db.commit()
    return created


def create_admin() -> int:
    full_name = input("Administrator full name: ").strip()
    if not full_name or len(full_name) > 100:
        raise ValueError("Full name must be between 1 and 100 characters")

    raw_email = input("Administrator email: ").strip()
    try:
        email = str(TypeAdapter(EmailStr).validate_python(raw_email)).lower()
    except ValidationError as exc:
        raise ValueError("Enter a valid email address") from exc

    password = getpass("Password (minimum 12 characters): ")
    confirmation = getpass("Confirm password: ")
    if len(password) < 12:
        raise ValueError("Password must contain at least 12 characters")
    if password != confirmation:
        raise ValueError("Passwords do not match")

    with SessionLocal() as db:
        active_admin_count = db.scalar(
            select(func.count())
            .select_from(User)
            .where(User.role == UserRole.ADMIN, User.is_active.is_(True))
        )
        if active_admin_count:
            raise ValueError(
                "An active administrator already exists; assign additional roles through user management"
            )
        existing = db.scalar(
            select(User).where(func.lower(User.email) == email)
        )
        if existing is not None:
            raise ValueError("An account with this email already exists")

        admin = User(
            full_name=full_name,
            email=email,
            password_hash=hash_password(password),
            role=UserRole.ADMIN,
        )
        db.add(admin)
        try:
            db.commit()
        except IntegrityError as exc:
            db.rollback()
            raise ValueError("Could not create administrator; email may already exist") from exc
        db.refresh(admin)
        return admin.id


def main() -> None:
    parser = argparse.ArgumentParser(description="DeskFlow administration commands")
    subparsers = parser.add_subparsers(dest="command", required=True)
    subparsers.add_parser(
        "create-admin", help="Create an initial administrator using secure prompts"
    )
    subparsers.add_parser(
        "seed-categories", help="Idempotently seed default categories"
    )
    args = parser.parse_args()
    if args.command == "create-admin":
        try:
            admin_id = create_admin()
        except (ValueError, EOFError, KeyboardInterrupt) as exc:
            parser.exit(1, f"Error: {exc}\n")
        print(f"Administrator account created (user ID {admin_id}).")
    elif args.command == "seed-categories":
        created = seed_categories()
        if created:
            print(f"Seeded categories: {', '.join(created)}")
        else:
            print("Categories are already seeded.")


if __name__ == "__main__":
    main()
