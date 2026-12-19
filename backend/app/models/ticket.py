from datetime import datetime
from enum import Enum
from typing import List, Optional

from sqlalchemy import String, Text, ForeignKey, DateTime, func
from sqlalchemy import Enum as SQLEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class TicketPriority(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    URGENT = "urgent"


class TicketStatus(str, Enum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"
    CLOSED = "closed"


class Ticket(Base):
    __tablename__ = "tickets"

    id: Mapped[int] = mapped_column(primary_key=True)

    title: Mapped[str] = mapped_column(String(150))

    description: Mapped[str] = mapped_column(Text)

    category_id: Mapped[int] = mapped_column(
        ForeignKey("categories.id"),
        index=True
    )

    created_by: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        index=True
    )

    assigned_to: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"),
        nullable=True,
        index=True
    )

    priority: Mapped[TicketPriority] = mapped_column(
        SQLEnum(TicketPriority),
        default=TicketPriority.MEDIUM
    )

    status: Mapped[TicketStatus] = mapped_column(
        SQLEnum(TicketStatus),
        default=TicketStatus.OPEN
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now()
    )

    # Relationships
    category: Mapped["Category"] = relationship("Category")
    creator: Mapped["User"] = relationship("User", foreign_keys=[created_by], back_populates="tickets_created")
    assignee: Mapped[Optional["User"]] = relationship("User", foreign_keys=[assigned_to], back_populates="tickets_assigned")
    comments: Mapped[List["Comment"]] = relationship("Comment", back_populates="ticket", cascade="all, delete-orphan")
