from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_roles
from app.database import get_db
from app.models.category import Category
from app.models.ticket import Ticket, TicketPriority, TicketStatus
from app.models.user import User, UserRole
from app.schemas.dashboard import (
    AdminDashboard,
    DailyTrend,
    DashboardData,
    EmployeeDashboard,
    ITSupportDashboard,
    TicketTrends,
)
from app.schemas.tickets import TicketRead

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


def _get_employee_dashboard(db: Session, user: User) -> EmployeeDashboard:
    stats_stmt = select(
        func.count().label("total"),
        func.sum(case((Ticket.status == TicketStatus.OPEN, 1), else_=0)).label("open_count"),
        func.sum(case((Ticket.status == TicketStatus.IN_PROGRESS, 1), else_=0)).label("in_progress_count"),
        func.sum(case((Ticket.status == TicketStatus.RESOLVED, 1), else_=0)).label("resolved_count"),
        func.sum(case((Ticket.status == TicketStatus.CLOSED, 1), else_=0)).label("closed_count"),
    ).where(Ticket.created_by == user.id)

    stats = db.execute(stats_stmt).first()

    recent_tickets = db.scalars(
        select(Ticket)
        .where(Ticket.created_by == user.id)
        .order_by(Ticket.created_at.desc(), Ticket.id.desc())
        .limit(5)
    ).all()

    return EmployeeDashboard(
        role=UserRole.EMPLOYEE,
        total_submitted=int(stats.total or 0) if stats else 0,
        open_tickets=int(stats.open_count or 0) if stats else 0,
        in_progress_tickets=int(stats.in_progress_count or 0) if stats else 0,
        resolved_tickets=int(stats.resolved_count or 0) if stats else 0,
        closed_tickets=int(stats.closed_count or 0) if stats else 0,
        recent_tickets=[TicketRead.model_validate(t) for t in recent_tickets],
    )


def _get_it_support_dashboard(db: Session, user: User) -> ITSupportDashboard:
    stats_stmt = select(
        func.count().label("assigned_total"),
        func.sum(case((Ticket.status == TicketStatus.OPEN, 1), else_=0)).label("pending_count"),
        func.sum(case((Ticket.status == TicketStatus.IN_PROGRESS, 1), else_=0)).label("in_progress_count"),
        func.sum(case((Ticket.status == TicketStatus.RESOLVED, 1), else_=0)).label("resolved_count"),
        func.sum(case((Ticket.status == TicketStatus.CLOSED, 1), else_=0)).label("closed_count"),
        func.sum(case((Ticket.priority == TicketPriority.HIGH, 1), else_=0)).label("high_priority_count"),
        func.sum(case((Ticket.priority == TicketPriority.URGENT, 1), else_=0)).label("urgent_count"),
    ).where(Ticket.assigned_to == user.id)

    stats = db.execute(stats_stmt).first()

    recent_tickets = db.scalars(
        select(Ticket)
        .where(Ticket.assigned_to == user.id)
        .order_by(Ticket.created_at.desc(), Ticket.id.desc())
        .limit(5)
    ).all()

    return ITSupportDashboard(
        role=UserRole.IT_SUPPORT,
        assigned_tickets=int(stats.assigned_total or 0) if stats else 0,
        pending_tickets=int(stats.pending_count or 0) if stats else 0,
        in_progress_tickets=int(stats.in_progress_count or 0) if stats else 0,
        resolved_tickets=int(stats.resolved_count or 0) if stats else 0,
        closed_tickets=int(stats.closed_count or 0) if stats else 0,
        high_priority_requests=int(stats.high_priority_count or 0) if stats else 0,
        urgent_requests=int(stats.urgent_count or 0) if stats else 0,
        recent_assigned_tickets=[TicketRead.model_validate(t) for t in recent_tickets],
    )


def _get_admin_dashboard(db: Session) -> AdminDashboard:
    total_tickets = db.scalar(select(func.count()).select_from(Ticket)) or 0
    total_users = db.scalar(select(func.count()).select_from(User)) or 0
    active_it_support = db.scalar(
        select(func.count())
        .select_from(User)
        .where(User.role == UserRole.IT_SUPPORT, User.is_active.is_(True))
    ) or 0
    unassigned_tickets = db.scalar(
        select(func.count())
        .select_from(Ticket)
        .where(Ticket.assigned_to.is_(None))
    ) or 0

    # Counts by status
    status_counts_raw = db.execute(
        select(Ticket.status, func.count(Ticket.id)).group_by(Ticket.status)
    ).all()
    tickets_by_status = {status.value: 0 for status in TicketStatus}
    for stat, count in status_counts_raw:
        tickets_by_status[stat.value] = count

    # Counts by priority
    priority_counts_raw = db.execute(
        select(Ticket.priority, func.count(Ticket.id)).group_by(Ticket.priority)
    ).all()
    tickets_by_priority = {priority.value: 0 for priority in TicketPriority}
    for prio, count in priority_counts_raw:
        tickets_by_priority[prio.value] = count

    # Counts by category
    category_counts_raw = db.execute(
        select(Category.name, func.count(Ticket.id))
        .outerjoin(Ticket, Category.id == Ticket.category_id)
        .group_by(Category.name)
    ).all()
    tickets_by_category = {cat_name: count for cat_name, count in category_counts_raw}

    # Trends: last 7 and 30 days
    now = datetime.now(timezone.utc)
    cutoff_7 = now - timedelta(days=7)
    cutoff_30 = now - timedelta(days=30)

    count_7 = db.scalar(
        select(func.count()).select_from(Ticket).where(Ticket.created_at >= cutoff_7)
    ) or 0
    count_30 = db.scalar(
        select(func.count()).select_from(Ticket).where(Ticket.created_at >= cutoff_30)
    ) or 0

    daily_raw = db.execute(
        select(func.date(Ticket.created_at).label("day"), func.count(Ticket.id))
        .where(Ticket.created_at >= cutoff_30)
        .group_by(func.date(Ticket.created_at))
        .order_by(func.date(Ticket.created_at).asc())
    ).all()

    daily_30_days = [DailyTrend(date=str(day), count=count) for day, count in daily_raw]
    cutoff_7_date_str = cutoff_7.strftime("%Y-%m-%d")
    daily_7_days = [
        trend for trend in daily_30_days if trend.date >= cutoff_7_date_str
    ]

    recent_tickets = db.scalars(
        select(Ticket)
        .order_by(Ticket.created_at.desc(), Ticket.id.desc())
        .limit(5)
    ).all()

    return AdminDashboard(
        role=UserRole.ADMIN,
        total_tickets=total_tickets,
        total_users=total_users,
        active_it_support=active_it_support,
        unassigned_tickets=unassigned_tickets,
        tickets_by_status=tickets_by_status,
        tickets_by_priority=tickets_by_priority,
        tickets_by_category=tickets_by_category,
        trends=TicketTrends(
            last_7_days=count_7,
            last_30_days=count_30,
            daily_7_days=daily_7_days,
            daily_30_days=daily_30_days,
        ),
        recent_tickets=[TicketRead.model_validate(t) for t in recent_tickets],
    )


@router.get("", response_model=DashboardData)
def get_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DashboardData:
    if current_user.role == UserRole.ADMIN:
        return _get_admin_dashboard(db)
    elif current_user.role == UserRole.IT_SUPPORT:
        return _get_it_support_dashboard(db, current_user)
    else:
        return _get_employee_dashboard(db, current_user)


@router.get("/employee", response_model=EmployeeDashboard)
def get_employee_dashboard_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> EmployeeDashboard:
    return _get_employee_dashboard(db, current_user)


@router.get("/it-support", response_model=ITSupportDashboard)
def get_it_support_dashboard_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.IT_SUPPORT, UserRole.ADMIN)),
) -> ITSupportDashboard:
    return _get_it_support_dashboard(db, current_user)


@router.get("/admin", response_model=AdminDashboard)
def get_admin_dashboard_endpoint(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> AdminDashboard:
    return _get_admin_dashboard(db)
