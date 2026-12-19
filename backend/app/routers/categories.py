from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.category import Category
from app.models.ticket import Ticket
from app.models.user import User, UserRole
from app.core.dependencies import get_current_user, require_roles
from app.schemas.category import CategoryRead, CategoryCreate, CategoryUpdate

router = APIRouter(prefix="/categories", tags=["categories"])
admin_only = require_roles(UserRole.ADMIN)

@router.get("", response_model=list[CategoryRead])
def list_categories(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
) -> list[CategoryRead]:
    if current_user.role == UserRole.ADMIN:
        categories = db.scalars(select(Category).order_by(Category.id)).all()
    else:
        categories = db.scalars(select(Category).where(Category.is_active == True).order_by(Category.id)).all()
    return categories

@router.post("", response_model=CategoryRead, status_code=status.HTTP_201_CREATED)
def create_category(
    category_in: CategoryCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_only)
) -> CategoryRead:
    existing = db.scalar(select(Category).where(func.lower(Category.name) == category_in.name.lower()))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Category with this name already exists"
        )
    category = Category(
        name=category_in.name,
        description=category_in.description,
        is_active=True
    )
    db.add(category)
    db.commit()
    db.refresh(category)
    return category

@router.patch("/{category_id}", response_model=CategoryRead)
def update_category(
    category_id: int,
    category_in: CategoryUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_only)
) -> CategoryRead:
    category = db.get(Category, category_id)
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")

    if category_in.name is not None:
        existing = db.scalar(select(Category).where(func.lower(Category.name) == category_in.name.lower(), Category.id != category_id))
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Category with this name already exists"
            )
        category.name = category_in.name

    if category_in.description is not None:
        category.description = category_in.description

    if category_in.is_active is not None:
        category.is_active = category_in.is_active

    db.commit()
    db.refresh(category)
    return category

@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(
    category_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(admin_only)
):
    category = db.get(Category, category_id)
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")

    # Preserve categories referenced by existing tickets
    count = db.scalar(select(func.count()).select_from(Ticket).where(Ticket.category_id == category_id))
    if count and count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete category referenced by existing tickets"
        )

    db.delete(category)
    db.commit()
    return
