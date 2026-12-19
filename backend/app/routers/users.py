from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_roles
from app.core.security import hash_password, verify_password
from app.database import get_db
from app.models.user import User, UserRole
from app.schemas.auth import UserRead
from app.schemas.users import (
    ProfileUpdate,
    UserActiveUpdate,
    UserList,
    UserRoleUpdate,
)


router = APIRouter(prefix="/users", tags=["user management"])
admin_only = require_roles(UserRole.ADMIN)


@router.get("", response_model=UserList)
def list_users(
    search: str | None = Query(default=None, max_length=255),
    role: UserRole | None = None,
    is_active: bool | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_only),
) -> UserList:
    filters = []
    if search and search.strip():
        term = f"%{search.strip()}%"
        filters.append(or_(User.full_name.ilike(term), User.email.ilike(term)))
    if role is not None:
        filters.append(User.role == role)
    if is_active is not None:
        filters.append(User.is_active == is_active)

    statement = select(User).where(*filters)
    total = db.scalar(select(func.count()).select_from(statement.subquery())) or 0
    users = db.scalars(
        statement.order_by(User.created_at.desc(), User.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return UserList(
        items=[UserRead.model_validate(user) for user in users],
        total=total,
        page=page,
        page_size=page_size,
    )


def _lock_active_administrators(db: Session) -> list[User]:
    return list(
        db.scalars(
            select(User)
            .where(User.role == UserRole.ADMIN, User.is_active.is_(True))
            .order_by(User.id)
            .with_for_update()
        ).all()
    )


def _ensure_another_active_admin(db: Session, user: User) -> None:
    if user.role == UserRole.ADMIN and user.is_active:
        active_admins = _lock_active_administrators(db)
        if len(active_admins) <= 1:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="The last active administrator cannot be demoted or deactivated",
            )


@router.patch("/{user_id}/role", response_model=UserRead)
def update_user_role(
    user_id: int,
    update: UserRoleUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_only),
) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    if user.role != update.role:
        if user.role == UserRole.ADMIN and update.role != UserRole.ADMIN:
            _ensure_another_active_admin(db, user)
        user.role = update.role
        db.commit()
        db.refresh(user)
    return user


@router.patch("/{user_id}/status", response_model=UserRead)
def update_user_status(
    user_id: int,
    update: UserActiveUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_only),
) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    if user.is_active != update.is_active:
        if not update.is_active:
            _ensure_another_active_admin(db, user)
        user.is_active = update.is_active
        db.commit()
        db.refresh(user)
    return user


@router.get("/me", response_model=UserRead)
def read_profile(current_user: User = Depends(get_current_user)) -> User:
    return current_user


@router.patch("/me", response_model=UserRead)
def update_profile(
    update: ProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> User:
    if update.current_password is not None:
        if not verify_password(update.current_password, current_user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Current password is incorrect",
            )
        current_user.password_hash = hash_password(update.new_password)

    if update.full_name is not None:
        current_user.full_name = update.full_name
    if update.email is not None:
        current_user.email = str(update.email).strip().lower()

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )
    db.refresh(current_user)
    return current_user
