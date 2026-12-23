from pydantic_settings import BaseSettings
from typing import List, Optional


class Settings(BaseSettings):
    # App
    APP_NAME: str = "EcoVision AI"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False
    FRONTEND_URL: str = "http://localhost:3000"
    ALLOWED_ORIGINS: List[str] = ["*"]

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://postgres:password@localhost:5432/ecovision"
    DATABASE_POOL_SIZE: int = 10
    DATABASE_MAX_OVERFLOW: int = 20

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # Security
    SECRET_KEY: str = "change-this-to-a-long-random-secret-key-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Cloudinary
    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = ""
    CLOUDINARY_API_SECRET: str = ""

    # Google Maps & OAuth Credentials
    GOOGLE_MAPS_API_KEY: str = ""
    GOOGLE_CLIENT_ID: str = "729104820194-ecovision.apps.googleusercontent.com"
    GOOGLE_CLIENT_SECRET: str = ""
    APPLE_CLIENT_ID: str = "com.ecovision.ai.service"

    # Email (SMTP)
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    EMAILS_FROM_NAME: str = "EcoVision AI"
    EMAILS_FROM_EMAIL: str = "noreply@ecovision.ai"

    # AI Model & Vision API Integration
    LIGHTWEIGHT_AI_MODE: bool = False
    MODEL_PATH: str = "../model/best.pt"
    CONFIDENCE_THRESHOLD: float = 0.25
    IOU_THRESHOLD: float = 0.45
    MAX_DETECTIONS: int = 300
    OPENROUTER_API_KEY: str = ""
    AI_API_KEY: str = ""
    GEMINI_API_KEY: str = ""
    OPENROUTER_BASE_URL: str = "https://openrouter.ai/api/v1"
    OPENROUTER_MODEL: str = "google/gemini-2.5-flash"
    GEMINI_MODEL: str = "gemini-3.1-flash-lite-preview"

    # Upload limits
    MAX_IMAGE_SIZE_MB: int = 10
    MAX_VIDEO_SIZE_MB: int = 100
    ALLOWED_IMAGE_TYPES: List[str] = ["image/jpeg", "image/png", "image/webp", "image/gif"]

    # Green Points
    BASE_POINTS_PER_DETECTION: int = 10
    RECYCLABLE_BONUS_POINTS: int = 15
    HAZARDOUS_CORRECT_POINTS: int = 20

    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
