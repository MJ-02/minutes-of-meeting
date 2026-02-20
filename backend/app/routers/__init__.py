"""API routers"""

from .auth import router as auth_router
from .meetings import router as meetings_router
from .users import router as users_router
from .admin import router as admin_router

__all__ = [
    "auth_router",
    "meetings_router",
    "users_router",
    "admin_router",
]
