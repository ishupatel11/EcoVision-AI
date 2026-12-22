import uuid
from datetime import datetime
from sqlalchemy import String, Boolean, Float, Integer, DateTime, Enum as SAEnum, Text, JSON, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

import enum

from app.database import Base


class UserRole(str, enum.Enum):
    admin = "admin"
    company = "company"
    user = "user"


class VerificationStatus(str, enum.Enum):
    pending_verification = "pending_verification"
    approved = "approved"
    rejected = "rejected"
    suspended = "suspended"
    documents_requested = "documents_requested"


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    username: Mapped[str] = mapped_column(String(100), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(50))
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(SAEnum(UserRole), default=UserRole.user, nullable=False, index=True)

    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    email_verification_token: Mapped[str | None] = mapped_column(String(255))

    # Location
    city: Mapped[str | None] = mapped_column(String(100))
    state: Mapped[str | None] = mapped_column(String(100))
    country: Mapped[str] = mapped_column(String(100), default="India")
    address: Mapped[str | None] = mapped_column(Text)
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)

    # Company Verification Module Fields
    company_name: Mapped[str | None] = mapped_column(String(200))
    owner_name: Mapped[str | None] = mapped_column(String(200))
    business_type: Mapped[str | None] = mapped_column(String(100))
    gst_number: Mapped[str | None] = mapped_column(String(50))
    registration_number: Mapped[str | None] = mapped_column(String(100))
    business_license_url: Mapped[str | None] = mapped_column(Text)
    pollution_certificate_url: Mapped[str | None] = mapped_column(Text)
    
    verification_status: Mapped[str] = mapped_column(String(50), default="pending_verification", index=True)
    verification_notes: Mapped[str | None] = mapped_column(Text)
    verified_by: Mapped[str | None] = mapped_column(String(100))
    verified_at: Mapped[datetime | None] = mapped_column(DateTime)
    rejection_reason: Mapped[str | None] = mapped_column(Text)
    suspension_reason: Mapped[str | None] = mapped_column(Text)
    documents_verified: Mapped[bool] = mapped_column(Boolean, default=False)

    # Stats & Gamification
    green_points: Mapped[int] = mapped_column(Integer, default=0)
    eco_score: Mapped[float] = mapped_column(Float, default=0.0)
    total_detections: Mapped[int] = mapped_column(Integer, default=0)
    total_co2_saved: Mapped[float] = mapped_column(Float, default=0.0)
    recycling_rate: Mapped[float] = mapped_column(Float, default=0.0)
    badges: Mapped[list | None] = mapped_column(JSON, default=list)

    # Profile & Preferences
    avatar_url: Mapped[str | None] = mapped_column(Text)
    bio: Mapped[str | None] = mapped_column(Text)
    device_token: Mapped[str | None] = mapped_column(Text)
    dark_mode_preference: Mapped[bool] = mapped_column(Boolean, default=True)
    language_preference: Mapped[str] = mapped_column(String(10), default="en")
    notification_settings: Mapped[dict | None] = mapped_column(JSON, default=lambda: {
        "email_notifications": True,
        "push_notifications": True,
        "points_alerts": True,
        "weekly_summary": True
    })

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    last_login: Mapped[datetime | None] = mapped_column(DateTime)

    # Relationships
    detections: Mapped[list["Detection"]] = relationship("Detection", back_populates="user", cascade="all, delete-orphan", lazy="selectin")
    feedbacks: Mapped[list["UserFeedback"]] = relationship("UserFeedback", back_populates="user", cascade="all, delete-orphan")
    green_points_log: Mapped[list["GreenPointsLog"]] = relationship("GreenPointsLog", back_populates="user", cascade="all, delete-orphan")
    favorite_centers: Mapped[list["FavoriteCenter"]] = relationship("FavoriteCenter", back_populates="user", cascade="all, delete-orphan")
    notifications: Mapped[list["Notification"]] = relationship("Notification", back_populates="user", cascade="all, delete-orphan")
