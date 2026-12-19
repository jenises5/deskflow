from datetime import date
from typing import Any, Union
from pydantic import BaseModel, ConfigDict
from app.models.user import UserRole
from app.schemas.tickets import TicketRead


class DailyTrend(BaseModel):
    date: str
    count: int


class EmployeeDashboard(BaseModel):
    role: UserRole = UserRole.EMPLOYEE
    total_submitted: int
    open_tickets: int
    in_progress_tickets: int
    resolved_tickets: int
    closed_tickets: int
    recent_tickets: list[TicketRead]

    model_config = ConfigDict(from_attributes=True)


class ITSupportDashboard(BaseModel):
    role: UserRole = UserRole.IT_SUPPORT
    assigned_tickets: int
    pending_tickets: int
    in_progress_tickets: int
    resolved_tickets: int
    closed_tickets: int
    high_priority_requests: int
    urgent_requests: int
    recent_assigned_tickets: list[TicketRead]

    model_config = ConfigDict(from_attributes=True)


class TicketTrends(BaseModel):
    last_7_days: int
    last_30_days: int
    daily_7_days: list[DailyTrend]
    daily_30_days: list[DailyTrend]


class AdminDashboard(BaseModel):
    role: UserRole = UserRole.ADMIN
    total_tickets: int
    total_users: int
    active_it_support: int
    unassigned_tickets: int
    tickets_by_status: dict[str, int]
    tickets_by_priority: dict[str, int]
    tickets_by_category: dict[str, int]
    trends: TicketTrends
    recent_tickets: list[TicketRead]

    model_config = ConfigDict(from_attributes=True)


DashboardData = Union[EmployeeDashboard, ITSupportDashboard, AdminDashboard]
