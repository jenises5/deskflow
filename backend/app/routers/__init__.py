from app.routers.auth import router as auth_router
from app.routers.categories import router as categories_router
from app.routers.comments import router as comments_router
from app.routers.dashboard import router as dashboard_router
from app.routers.tickets import router as tickets_router
from app.routers.users import router as users_router

__all__ = [
    "auth_router",
    "categories_router",
    "comments_router",
    "dashboard_router",
    "tickets_router",
    "users_router",
]
