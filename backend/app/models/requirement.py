import uuid
from datetime import datetime
from sqlalchemy import String, Float, Integer, DateTime, Boolean, Text, ForeignKey, Enum as SAEnum, JSON, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

import enum
from app.database import Base


class RequirementStatus(str, enum.Enum):
    active = "active"
    fulfilled = "fulfilled"
    expired = "expired"


class PickupStatus(str, enum.Enum):
    pending = "pending"
    accepted = "accepted"
    pickup_scheduled = "pickup_scheduled"
    on_the_way = "on_the_way"
    collected = "collected"
    completed = "completed"
    cancelled = "cancelled"


class CompanyRequirement(Base):
    __tablename__ = "company_requirements"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    company_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), index=True)
    
    # Company Details
    company_name: Mapped[str] = mapped_column(String(200), nullable=False)
    company_logo: Mapped[str | None] = mapped_column(Text)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False)
    rating: Mapped[float] = mapped_column(Float, default=4.8)
    
    # Requirement Details
    waste_category: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    waste_type_title: Mapped[str] = mapped_column(String(200), nullable=False)
    quantity_required_ton: Mapped[float] = mapped_column(Float, nullable=False)
    quantity_fulfilled_ton: Mapped[float] = mapped_column(Float, default=0.0)
    price_per_ton: Mapped[float] = mapped_column(Float, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="INR")
    
    # Options
    pickup_available: Mapped[bool] = mapped_column(Boolean, default=True)
    expiry_date: Mapped[datetime | None] = mapped_column(DateTime)
    description: Mapped[str | None] = mapped_column(Text)
    
    # Location
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)
    city: Mapped[str | None] = mapped_column(String(100))
    state: Mapped[str | None] = mapped_column(String(100))
    country: Mapped[str | None] = mapped_column(String(100))
    
    status: Mapped[RequirementStatus] = mapped_column(SAEnum(RequirementStatus), default=RequirementStatus.active, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)
    
    # Relationships
    pickups: Mapped[list["WastePickupRequest"]] = relationship("WastePickupRequest", back_populates="requirement")


class WastePickupRequest(Base):
    __tablename__ = "waste_pickup_requests"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), index=True)
    requirement_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("company_requirements.id"), index=True)
    cluster_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("pickup_clusters.id"), index=True, nullable=True)
    detection_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("detections.id"), index=True)

    # Request Details
    company_name: Mapped[str] = mapped_column(String(200), nullable=False)
    waste_category: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    estimated_weight_ton: Mapped[float] = mapped_column(Float, nullable=False)
    price_per_ton: Mapped[float] = mapped_column(Float, nullable=False)
    total_estimated_earnings: Mapped[float] = mapped_column(Float, nullable=False)
    
    # Submission Data
    image_url: Mapped[str | None] = mapped_column(Text)
    pickup_address: Mapped[str] = mapped_column(Text, nullable=False)
    pickup_date: Mapped[str] = mapped_column(String(100), nullable=False)
    notes: Mapped[str | None] = mapped_column(Text)
    
    # Actions & Counter Offer
    counter_price_per_ton: Mapped[float | None] = mapped_column(Float)
    counter_weight_ton: Mapped[float | None] = mapped_column(Float)
    scheduled_pickup_date: Mapped[str | None] = mapped_column(String(100))
    assigned_driver_name: Mapped[str | None] = mapped_column(String(100))
    assigned_driver_phone: Mapped[str | None] = mapped_column(String(50))
    rejection_reason: Mapped[str | None] = mapped_column(Text)
    
    status: Mapped[PickupStatus] = mapped_column(SAEnum(PickupStatus), default=PickupStatus.pending, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)

    # Stage Timestamps
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    on_the_way_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    collected_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    # Citizen Review & Rating
    rating: Mapped[float | None] = mapped_column(Float, nullable=True)
    review_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    # Relationships
    user: Mapped["User"] = relationship("User")
    requirement: Mapped["CompanyRequirement"] = relationship("CompanyRequirement", back_populates="pickups")
    cluster: Mapped["PickupCluster"] = relationship("PickupCluster", back_populates="pickup_requests")
    messages: Mapped[list["ChatMessage"]] = relationship("ChatMessage", back_populates="pickup_request", cascade="all, delete-orphan")


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    pickup_request_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("waste_pickup_requests.id"), index=True)
    sender_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), index=True)
    sender_name: Mapped[str] = mapped_column(String(200), nullable=False)
    sender_role: Mapped[str] = mapped_column(String(50), default="user") # "user" or "company"
    
    message_type: Mapped[str] = mapped_column(String(50), default="text") # "text", "image", "location"
    text_content: Mapped[str | None] = mapped_column(Text)
    image_url: Mapped[str | None] = mapped_column(Text)
    location_data: Mapped[dict | None] = mapped_column(JSON)
    
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)

    pickup_request: Mapped["WastePickupRequest"] = relationship("WastePickupRequest", back_populates="messages")
