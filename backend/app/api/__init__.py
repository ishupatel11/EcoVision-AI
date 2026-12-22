from app.api.auth import router as auth_router
from app.api.user import router as user_router
from app.api.detection import router as detection_router
from app.api.analytics import router as analytics_router
from app.api.admin import router as admin_router
from app.api.ws import router as ws_router
from app.api.ai import router as ai_router
from app.api.requirement import router as requirement_router
from app.api.company import router as company_router
from app.api.admin_verification import router as admin_verification_router
from app.api.cluster import router as cluster_router

__all__ = [
    "auth_router", "user_router", "detection_router", "analytics_router",
    "admin_router", "ws_router", "ai_router", "requirement_router",
    "company_router", "admin_verification_router", "cluster_router"
]
