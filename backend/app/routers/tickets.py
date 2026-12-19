from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, func, or_, case
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.ticket import Ticket, TicketPriority, TicketStatus
from app.models.category import Category
from app.models.user import User, UserRole
from app.core.dependencies import get_current_user
from app.schemas.tickets import TicketRead, TicketCreate, TicketUpdate, TicketList

router = APIRouter(prefix="/tickets", tags=["tickets"])

ALLOWED_TRANSITIONS = {
    TicketStatus.OPEN: [TicketStatus.IN_PROGRESS],
    TicketStatus.IN_PROGRESS: [TicketStatus.RESOLVED],
    TicketStatus.RESOLVED: [TicketStatus.CLOSED],
    TicketStatus.CLOSED: [],
}


def _validate_status_transition(current_status: TicketStatus, new_status: TicketStatus):
    if current_status == new_status:
        return
    if new_status not in ALLOWED_TRANSITIONS[current_status]:
        allowed = [s.value for s in ALLOWED_TRANSITIONS[current_status]]
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status transition from {current_status.value} to {new_status.value}. "
                   f"Allowed next: {allowed if allowed else 'None'}"
        )


@router.get("", response_model=TicketList)
def list_tickets(
    search: str | None = Query(default=None, max_length=255),
    status: TicketStatus | None = None,
    priority: TicketPriority | None = None,
    category_id: int | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    sort_by: str = Query(default="created_at"),
    sort_order: str = Query(default="desc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
) -> TicketList:
    filters = []

    # Role-based visibility
    if current_user.role == UserRole.EMPLOYEE:
        filters.append(Ticket.created_by == current_user.id)
    elif current_user.role == UserRole.IT_SUPPORT:
        filters.append(Ticket.assigned_to == current_user.id)
    # Admin sees all

    if search:
        term = f"%{search.strip()}%"
        filters.append(or_(Ticket.title.ilike(term), Ticket.description.ilike(term)))

    if status:
        filters.append(Ticket.status == status)

    if priority:
        filters.append(Ticket.priority == priority)

    if category_id:
        filters.append(Ticket.category_id == category_id)

    query = select(Ticket).where(*filters)

    # Sorting
    sort_col = getattr(Ticket, sort_by, Ticket.created_at)
    if sort_order == "desc":
        query = query.order_by(sort_col.desc())
    else:
        query = query.order_by(sort_col.asc())

    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    tickets = db.scalars(
        query.offset((page - 1) * page_size).limit(page_size)
    ).all()

    return TicketList(
        items=[TicketRead.model_validate(t) for t in tickets],
        total=total,
        page=page,
        page_size=page_size
    )


@router.post("", response_model=TicketRead, status_code=status.HTTP_201_CREATED)
def create_ticket(
    ticket_in: TicketCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
) -> Ticket:
    # Validate category
    category = db.get(Category, ticket_in.category_id)
    if not category:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Category not found")
    if not category.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot use an inactive category")

    ticket = Ticket(
        title=ticket_in.title,
        description=ticket_in.description,
        category_id=ticket_in.category_id,
        priority=ticket_in.priority,
        created_by=current_user.id,
        status=TicketStatus.OPEN
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return ticket


@router.get("/{ticket_id}", response_model=TicketRead)
def read_ticket(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
) -> Ticket:
    ticket = db.get(Ticket, ticket_id)
    if not ticket:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")

    # Permissions
    if current_user.role == UserRole.EMPLOYEE and ticket.created_by != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    if current_user.role == UserRole.IT_SUPPORT and ticket.assigned_to != current_user.id and ticket.created_by != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    return ticket


@router.patch("/{ticket_id}", response_model=TicketRead)
def update_ticket(
    ticket_id: int,
    ticket_in: TicketUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
) -> Ticket:
    ticket = db.get(Ticket, ticket_id)
    if not ticket:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")

    # Permissions
    is_admin = current_user.role == UserRole.ADMIN
    is_creator = ticket.created_by == current_user.id
    is_assignee = ticket.assigned_to == current_user.id

    if not (is_admin or (is_creator and current_user.role == UserRole.EMPLOYEE) or (is_assignee and current_user.role == UserRole.IT_SUPPORT)):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    # Employee constraints
    if current_user.role == UserRole.EMPLOYEE:
        if ticket.status != TicketStatus.OPEN:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only open tickets can be edited by employees")
        if ticket_in.status is not None and ticket_in.status != ticket.status:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Employees cannot change ticket status")
        if ticket_in.assigned_to is not None:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Employees cannot assign tickets")

    # IT Support constraints
    if current_user.role == UserRole.IT_SUPPORT:
        if ticket_in.assigned_to is not None and ticket_in.assigned_to != ticket.assigned_to:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only administrators can assign tickets")

    # Field updates
    if ticket_in.title is not None:
        ticket.title = ticket_in.title
    if ticket_in.description is not None:
        ticket.description = ticket_in.description

    if ticket_in.category_id is not None:
        category = db.get(Category, ticket_in.category_id)
        if not category:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Category not found")
        if not category.is_active:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot use an inactive category")
        ticket.category_id = ticket_in.category_id

    if ticket_in.priority is not None:
        ticket.priority = ticket_in.priority

    if ticket_in.status is not None:
        _validate_status_transition(ticket.status, ticket_in.status)
        ticket.status = ticket_in.status

    if ticket_in.assigned_to is not None and is_admin:
        if ticket_in.assigned_to is not None:
            assignee = db.get(User, ticket_in.assigned_to)
            if not assignee:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Assignee not found")
            if assignee.role != UserRole.IT_SUPPORT:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tickets can only be assigned to IT Support personnel")
            if not assignee.is_active:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot assign tickets to inactive personnel")
            ticket.assigned_to = ticket_in.assigned_to
        else:
            ticket.assigned_to = None

    db.commit()
    db.refresh(ticket)
    return ticket


@router.delete("/{ticket_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_ticket(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    ticket = db.get(Ticket, ticket_id)
    if not ticket:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")

    is_admin = current_user.role == UserRole.ADMIN
    is_creator = ticket.created_by == current_user.id

    if not (is_admin or (is_creator and current_user.role == UserRole.EMPLOYEE and ticket.status == TicketStatus.OPEN)):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied or ticket is not open")

    db.delete(ticket)
    db.commit()
    return
