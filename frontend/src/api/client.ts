import axios, { type InternalAxiosRequestConfig } from 'axios';
import type { User, UserList, Category, CategoryCreate, CategoryUpdate, CategoryList, Ticket, TicketCreate, TicketUpdate, TicketList, Comment, CommentCreate, CommentList, DashboardData, EmployeeDashboard, ITSupportDashboard, AdminDashboard, PaginationParams, Token } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

let accessToken: string | null = null;

export const setAccessToken = (token: string | null) => {
  accessToken = token;
  if (token) {
    localStorage.setItem('access_token', token);
  } else {
    localStorage.removeItem('access_token');
  }
};

export const getAccessToken = (): string | null => {
  if (accessToken) return accessToken;
  const stored = localStorage.getItem('access_token');
  if (stored) {
    accessToken = stored;
    return stored;
  }
  return null;
};

api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAccessToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      setAccessToken(null);
      // Don't redirect here - let the auth context handle it
      window.dispatchEvent(new CustomEvent('auth:logout'));
    }
    return Promise.reject(error);
  }
);

// Auth endpoints
export const authApi = {
  register: (data: { full_name: string; email: string; password: string }) =>
    api.post<User>('/auth/register', data).then(r => r.data),

  login: (email: string, password: string) =>
    api.post<Token>('/auth/login', new URLSearchParams({ username: email, password }), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    }).then(r => r.data),

  me: () => api.get<User>('/auth/me').then(r => r.data),
};

// User endpoints
export const usersApi = {
  list: (params?: { page?: number; page_size?: number; search?: string; role?: string; is_active?: boolean }) =>
    api.get<UserList>('/users', { params }).then(r => r.data),

  updateRole: (userId: number, role: string) =>
    api.patch<User>(`/users/${userId}/role`, { role }).then(r => r.data),

  updateStatus: (userId: number, is_active: boolean) =>
    api.patch<User>(`/users/${userId}/status`, { is_active }).then(r => r.data),

  getProfile: () => api.get<User>('/users/me').then(r => r.data),

  updateProfile: (data: { full_name?: string; email?: string; current_password?: string; new_password?: string }) =>
    api.patch<User>('/users/me', data).then(r => r.data),
};

// Category endpoints
export const categoriesApi = {
  list: (params?: PaginationParams & {
    search?: string;
    is_active?: boolean;
  }) =>
    api.get<Category[]>('/categories').then(r => {
      let items = r.data;

      const search = params?.search?.trim().toLowerCase();

      if (search) {
        items = items.filter(c =>
          c.name.toLowerCase().includes(search) ||
          (c.description || '').toLowerCase().includes(search)
        );
      }

      const isActive = params?.is_active;

      if (typeof isActive === 'boolean') {
        items = items.filter(c => c.is_active === isActive);
      }

      const total = items.length;
      const page = params?.page ?? 1;
      const page_size = params?.page_size ?? Math.max(total, 1);
      const start = (page - 1) * page_size;

      const result: CategoryList = {
        items: items.slice(start, start + page_size),
        total,
        page,
        page_size,
      };

      return result;
    }),

  create: (data: CategoryCreate) =>
    api.post<Category>('/categories', data).then(r => r.data),

  update: (id: number, data: CategoryUpdate) =>
    api.patch<Category>(`/categories/${id}`, data).then(r => r.data),

  delete: (id: number) =>
    api.delete(`/categories/${id}`).then(r => r.data),
};

// Ticket endpoints
export const ticketsApi = {
  list: (params?: PaginationParams) =>
    api.get<TicketList>('/tickets', { params }).then(r => r.data),

  create: (data: TicketCreate) =>
    api.post<Ticket>('/tickets', data).then(r => r.data),

  get: (id: number) =>
    api.get<Ticket>(`/tickets/${id}`).then(r => r.data),

  update: (id: number, data: TicketUpdate) =>
    api.patch<Ticket>(`/tickets/${id}`, data).then(r => r.data),

  delete: (id: number) =>
    api.delete(`/tickets/${id}`).then(r => r.data),
};

// Comment endpoints
export const commentsApi = {
  list: (ticketId: number, params?: { page?: number; page_size?: number }) =>
    api.get<CommentList>(`/tickets/${ticketId}/comments`, { params }).then(r => r.data),

  create: (ticketId: number, data: CommentCreate) =>
    api.post<Comment>(`/tickets/${ticketId}/comments`, data).then(r => r.data),
};

// Dashboard endpoints
export const dashboardApi = {
  get: () => api.get<DashboardData>('/dashboard').then(r => r.data),

  getEmployee: () => api.get<EmployeeDashboard>('/dashboard/employee').then(r => r.data),

  getITSupport: () => api.get<ITSupportDashboard>('/dashboard/it-support').then(r => r.data),

  getAdmin: () => api.get<AdminDashboard>('/dashboard/admin').then(r => r.data),
};

// Re-export types
export type { User, UserList, UserCreate, ProfileUpdate, Category, CategoryCreate, CategoryUpdate, Ticket, TicketCreate, TicketUpdate, TicketList, Comment, CommentCreate, CommentList, DashboardData, EmployeeDashboard, ITSupportDashboard, AdminDashboard, PaginationParams } from '../types';