import uuid
from datetime import datetime
from sqlalchemy import String, Float, Integer, DateTime, Boolean, Text, ForeignKey, Enum as SAEnum, JSON, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

import enum

from app.database import Base


class WasteCategory(str, enum.Enum):
    plastic_bottle = "plastic_bottle"
    paper = "paper"
    cardboard = "cardboard"
    glass = "glass"
    metal = "metal"
    food_waste = "food_waste"
    organic_waste = "organic_waste"
    battery = "battery"
    e_waste = "e_waste"
    clothes = "clothes"
    wood = "wood"
    rubber = "rubber"
    medicine_waste = "medicine_waste"
    mask = "mask"
    tetrapack = "tetrapack"
    can = "can"
    bottle_cap = "bottle_cap"
    plastic_bag = "plastic_bag"
    styrofoam = "styrofoam"
    electronic_component = "electronic_component"
    hazardous_waste = "hazardous_waste"
    none = "none"
    unknown = "unknown"


class ColorCode(str, enum.Enum):
    GREEN = "GREEN"    # Recyclable
    YELLOW = "YELLOW"  # Reusable
    RED = "RED"        # Hazardous
    BLUE = "BLUE"      # Organic


class DetectionStatus(str, enum.Enum):
    pending = "pending"
    processed = "processed"
    failed = "failed"


class Detection(Base):
    __tablename__ = "detections"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), index=True)

    # Images
    image_url: Mapped[str] = mapped_column(Text, nullable=False)
    thumbnail_url: Mapped[str | None] = mapped_column(Text)
    annotated_image_url: Mapped[str | None] = mapped_column(Text)

    # Primary detection result
    object_name: Mapped[str] = mapped_column(String(200), nullable=False)
    waste_category: Mapped[WasteCategory] = mapped_column(SAEnum(WasteCategory), nullable=False)
    confidence_score: Mapped[float] = mapped_column(Float, nullable=False)
    color_code: Mapped[ColorCode] = mapped_column(SAEnum(ColorCode), nullable=False)

    # Classification
    is_recyclable: Mapped[bool] = mapped_column(Boolean, default=False)
    recyclability_reason: Mapped[str | None] = mapped_column(Text)
    disposal_method: Mapped[str | None] = mapped_column(Text)
    recycling_instructions: Mapped[str | None] = mapped_column(Text)

    # All detection boxes (multiple objects in one image)
    bounding_boxes: Mapped[list | None] = mapped_column(JSON)  # [{x1,y1,x2,y2,class,confidence}]
    raw_predictions: Mapped[dict | None] = mapped_column(JSON)  # full YOLO output

    # XAI
    xai_explanation: Mapped[dict | None] = mapped_column(JSON)  # {heatmap_url, key_regions, reasoning}

    # Circular Economy
    estimated_value: Mapped[float | None] = mapped_column(Float)  # INR value if recycled
    carbon_saved: Mapped[float | None] = mapped_column(Float)  # kg CO2
    environmental_impact: Mapped[str | None] = mapped_column(Text)
    reuse_ideas: Mapped[str | None] = mapped_column(Text)
    diy_ideas: Mapped[str | None] = mapped_column(Text)

    # Location
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)
    city: Mapped[str | None] = mapped_column(String(100))
    state: Mapped[str | None] = mapped_column(String(100))
    country: Mapped[str | None] = mapped_column(String(100))

    # Metadata
    device_type: Mapped[str | None] = mapped_column(String(100))
    source: Mapped[str | None] = mapped_column(String(50))  # upload, camera, video
    status: Mapped[DetectionStatus] = mapped_column(SAEnum(DetectionStatus), default=DetectionStatus.pending)
    green_points_awarded: Mapped[int] = mapped_column(Integer, default=0)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    user: Mapped["User"] = relationship("User", back_populates="detections")
    feedbacks: Mapped[list["UserFeedback"]] = relationship("UserFeedback", back_populates="detection")
