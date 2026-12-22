from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from loguru import logger
import time
import os

os.makedirs(os.path.expanduser("~/.cache/matplotlib"), exist_ok=True)
os.environ["MPLCONFIGDIR"] = os.path.expanduser("~/.cache/matplotlib")

try:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.font_manager as fm
    fm._get_macos_fonts = lambda: []
except Exception:
    pass

from app.config import settings
from app.database import init_db
from app.services.yolo_service import yolo_service
from app.services.clip_service import clip_classifier
from app.api import auth_router, user_router, detection_router, analytics_router, admin_router, ws_router, ai_router

limiter = Limiter(key_func=get_remote_address)

from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info(f"Starting {settings.APP_NAME} v{settings.APP_VERSION} (lightweight_ai_mode={settings.LIGHTWEIGHT_AI_MODE})")
    await init_db()
    if not settings.LIGHTWEIGHT_AI_MODE:
        yolo_service.load_model()
        clip_classifier.load_model()
    else:
        yolo_service.load_model()
    logger.info("Application ready")
    yield
    logger.info("Application shutting down")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="""
## EcoVision AI – Smart Waste Segregation & Circular Economy SaaS

AI-powered waste detection, classification, real-time analytics, user data isolation, and circular economy recommendations.
    """,
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# Static files for uploaded avatars and user images
os.makedirs("static/uploads/avatars", exist_ok=True)
app.mount("/static", StaticFiles(directory="static"), name="static")

# Middlewares
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

# CORSMiddleware added last so it evaluates first on incoming requests & handles OPTIONS preflights
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start = time.time()
    response = await call_next(request)
    elapsed = round((time.time() - start) * 1000, 2)
    logger.info(f"{request.method} {request.url.path} → {response.status_code} ({elapsed}ms)")
    response.headers["X-Process-Time"] = str(elapsed)
    return response


from app.api import (
    auth_router, user_router, detection_router,
    analytics_router, admin_router, ws_router, ai_router, requirement_router, company_router, admin_verification_router, cluster_router
)

# Routers
app.include_router(auth_router, prefix="/api/v1")
app.include_router(user_router, prefix="/api/v1")
app.include_router(detection_router, prefix="/api/v1")
app.include_router(analytics_router, prefix="/api/v1")
app.include_router(admin_router, prefix="/api/v1")
app.include_router(ws_router, prefix="/api/v1")
app.include_router(ai_router, prefix="/api/v1")
app.include_router(requirement_router, prefix="/api/v1")
app.include_router(company_router, prefix="/api/v1")
app.include_router(admin_verification_router, prefix="/api/v1")
app.include_router(cluster_router, prefix="/api/v1")



@app.get("/health", tags=["System"])
async def health_check():
    from app.database import is_sqlite
    from app.services.ai_service import ai_service

    db_type = "sqlite" if is_sqlite else "postgresql"
    model_info = yolo_service.get_model_info()
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "database_type": db_type,
        "lightweight_ai_mode": settings.LIGHTWEIGHT_AI_MODE,
        "vision_api_configured": ai_service.has_vision_api_key,
        "vision_provider": ai_service.provider,
        "model_loaded": yolo_service._model is not None,
        "model_type": model_info.get("model_type"),
        "is_custom_trained": model_info.get("is_custom_trained", False),
        "clip_loaded": model_info.get("clip_loaded", False),
    }


@app.get("/", tags=["System"])
async def root():
    return {
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "docs": "/docs",
        "health": "/health",
        "api_prefix": "/api/v1",
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=False)
