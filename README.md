# DeskFlow — IT Helpdesk Ticketing System

DeskFlow is a robust IT helpdesk ticketing system built with FastAPI, PostgreSQL, SQLAlchemy (async/sync), Alembic, Pydantic v2, and JWT authentication.

## Features & Architecture

### 1. Authentication & User Management
- **JWT Authentication**: Secure login endpoints issuing bearer tokens.
- **Role-Based Access Control (RBAC)**: Supports three roles:
  - `employee`: Submits and manages own open tickets, views categories, comments on own tickets.
  - `it_support`: Manages assigned tickets, updates ticket status/progress, comments on assigned tickets.
  - `admin`: Full administrative control over users, categories, ticket assignments, and global dashboard analytics.
- **Security Safeguards**: Last-active-administrator protection via database row-level locking (`WITH FOR UPDATE`) to prevent accidental lockout.

### 2. Category Management
- CRUD operations for ticket categories (Hardware, Software, Network, Account Access, Other).
- Case-insensitive duplicate name prevention.
- Preservation of categories referenced by existing tickets.
- Idempotent CLI seeding command.

### 3. Ticket & Comment Management
- Complete ticket lifecycle: `OPEN` → `IN_PROGRESS` → `RESOLVED` → `CLOSED`.
- Priority levels: `low`, `medium`, `high`, `urgent`.
- Pagination, search, filtering (by status, priority, category), and sorting.
- Ticket comments with role-based access rules and closed-ticket restrictions.

### 4. Dashboard Analytics
- Role-scoped analytics endpoints providing summary metrics, counts by status/priority/category, and creation trends over 7 and 30 days.

---

## Setup & Installation

1. Clone repository and navigate to `backend/`.
2. Create and activate a Python virtual environment:
   ```bash
   python -m venv .venv
   source .venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Configure environment variables in `backend/.env`:
   ```env
   DATABASE_URL=postgresql+psycopg://deskflow_user:deskflow_local_dev@127.0.0.1:5435/deskflow_db
   JWT_SECRET=your_jwt_secret_key_here
   ALLOWED_ORIGINS=["http://localhost:3000"]
   ```

---

## Database Migrations & CLI Commands

- Apply database migrations:
  ```bash
  alembic upgrade head
  ```
- Create initial administrator:
  ```bash
  python -m app.cli create-admin
  ```
- Seed default categories:
  ```bash
  python -m app.cli seed-categories
  ```

---

## Running the Application

Start the FastAPI development server with Uvicorn:
```bash
uvicorn app.main:app --reload
```

## Running Tests

Run the backend test suite with pytest:
```bash
python -m pytest tests/ -v
```
