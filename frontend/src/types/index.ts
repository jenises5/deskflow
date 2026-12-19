export type UserRole = 'employee' | 'it_support' | 'admin';

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface UserCreate {
  full_name: string;
  email: string;
  password: string;
}

export interface UserRead extends User {}

export interface UserList {
  items: UserRead[];
  total: number;
  page: number;
  page_size: number;
}

export interface ProfileUpdate {
  full_name?: string;
  email?: string;
  current_password?: string;
  new_password?: string;
}

export interface UserRoleUpdate {
  role: UserRole;
}

export interface UserActiveUpdate {
  is_active: boolean;
}

export interface Token {
  access_token: string;
  token_type: string;
}

export interface Category {
  id: number;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface CategoryCreate {
  name: string;
  description?: string;
}

export interface CategoryUpdate {
  name?: string;
  description?: string;
  is_active?: boolean;
}

export interface CategoryList {
  items: Category[];
  total: number;
  page: number;
  page_size: number;
}

export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface Ticket {
  id: number;
  title: string;
  description: string;
  category_id: number;
  created_by: number;
  assigned_to: number | null;
  priority: TicketPriority;
  status: TicketStatus;
  created_at: string;
  updated_at: string;
  category?: Category;
  creator?: User;
  assignee?: User | null;
}

export interface TicketCreate {
  title: string;
  description: string;
  category_id: number;
  priority?: TicketPriority;
}

export interface TicketUpdate {
  title?: string;
  description?: string;
  category_id?: number;
  priority?: TicketPriority;
  status?: TicketStatus;
  assigned_to?: number | null;
}

export interface TicketList {
  items: Ticket[];
  total: number;
  page: number;
  page_size: number;
}

export interface Comment {
  id: number;
  ticket_id: number;
  author_id: number;
  author_name: string;
  message: string;
  created_at: string;
}

export interface CommentCreate {
  message: string;
}

export interface CommentList {
  items: Comment[];
  total: number;
  page: number;
  page_size: number;
}

// Dashboard types
export interface DailyTrend {
  date: string;
  count: number;
}

export interface TicketTrends {
  last_7_days: number;
  last_30_days: number;
  daily_7_days: DailyTrend[];
  daily_30_days: DailyTrend[];
}

export interface EmployeeDashboard {
  role: 'employee';
  total_submitted: number;
  open_tickets: number;
  in_progress_tickets: number;
  resolved_tickets: number;
  closed_tickets: number;
  recent_tickets: Ticket[];
}

export interface ITSupportDashboard {
  role: 'it_support';
  assigned_tickets: number;
  pending_tickets: number;
  in_progress_tickets: number;
  resolved_tickets: number;
  closed_tickets: number;
  high_priority_requests: number;
  urgent_requests: number;
  recent_assigned_tickets: Ticket[];
}

export interface AdminDashboard {
  role: 'admin';
  total_tickets: number;
  total_users: number;
  active_it_support: number;
  unassigned_tickets: number;
  tickets_by_status: Record<string, number>;
  tickets_by_priority: Record<string, number>;
  tickets_by_category: Record<string, number>;
  trends: TicketTrends;
  recent_tickets: Ticket[];
}

export type DashboardData = EmployeeDashboard | ITSupportDashboard | AdminDashboard;

export interface PaginationParams {
  page?: number;
  page_size?: number;
  search?: string;
  status?: TicketStatus;
  priority?: TicketPriority;
  category_id?: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}
