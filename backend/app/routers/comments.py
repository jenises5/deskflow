from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.database import get_db
from app.models.comment import Comment
from app.models.ticket import Ticket, TicketStatus
from app.models.user import User, UserRole
from app.schemas.comments import CommentCreate, CommentList, CommentRead

router = APIRouter(prefix="/tickets/{ticket_id}/comments", tags=["comments"])


def _check_ticket_access(ticket: Ticket, user: User, for_commenting: bool = False) -> None:
    if user.role == UserRole.ADMIN:
        return

    if user.role == UserRole.EMPLOYEE:
        if ticket.created_by != user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access comments for this ticket",
            )
        return

    if user.role == UserRole.IT_SUPPORT:
        if for_commenting:
            if ticket.assigned_to != user.id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="IT Support personnel can only comment on assigned tickets",
                )
        else:
            if ticket.assigned_to != user.id and ticket.created_by != user.id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You do not have permission to view comments for this ticket",
                )
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have permission to access this ticket",
    )


@router.post("", response_model=CommentRead, status_code=status.HTTP_201_CREATED)
def create_comment(
    ticket_id: int,
    comment_data: CommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CommentRead:
    ticket = db.get(Ticket, ticket_id)
    if ticket is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found",
        )

    _check_ticket_access(ticket, current_user, for_commenting=True)

    if ticket.status == TicketStatus.CLOSED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot comment on a closed ticket",
        )

    comment = Comment(
        ticket_id=ticket.id,
        author_id=current_user.id,
        message=comment_data.message.strip(),
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)

    return CommentRead(
        id=comment.id,
        ticket_id=comment.ticket_id,
        author_id=comment.author_id,
        author_name=current_user.full_name,
        message=comment.message,
        created_at=comment.created_at,
    )


@router.get("", response_model=CommentList)
def list_comments(
    ticket_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CommentList:
    ticket = db.get(Ticket, ticket_id)
    if ticket is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found",
        )

    _check_ticket_access(ticket, current_user, for_commenting=False)

    statement = (
        select(Comment, User.full_name.label("author_name"))
        .join(User, Comment.author_id == User.id)
        .where(Comment.ticket_id == ticket.id)
        .order_by(Comment.created_at.asc(), Comment.id.asc())
    )

    total = db.scalar(
        select(func.count())
        .select_from(Comment)
        .where(Comment.ticket_id == ticket.id)
    ) or 0

    results = db.execute(
        statement.offset((page - 1) * page_size).limit(page_size)
    ).all()

    items = [
        CommentRead(
            id=comment.id,
            ticket_id=comment.ticket_id,
            author_id=comment.author_id,
            author_name=author_name,
            message=comment.message,
            created_at=comment.created_at,
        )
        for comment, author_name in results
    ]

    return CommentList(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )
