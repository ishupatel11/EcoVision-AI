from pydantic import BaseModel, Field
from typing import Optional, List, Any
from datetime import datetime
import uuid


class BoundingBox(BaseModel):
    x1: float
    y1: float
    x2: float
    y2: float
    class_name: str
    confidence: float
    color_code: str


class CircularEconomyInfo(BaseModel):
    category: str
    recycle_how: str
    reuse_ideas: List[str]
    diy_ideas: List[str]
    estimated_value_inr: float
    carbon_saved_ton: float
    carbon_saved_kg: Optional[float] = None
    environmental_impact: str
    donation_options: Optional[List[str]] = None


class DetectionResponse(BaseModel):
    id: uuid.UUID
    user_id: Optional[uuid.UUID]
    image_url: str
    thumbnail_url: Optional[str]
    annotated_image_url: Optional[str]
    object_name: str
    waste_category: str
    confidence_score: float
    color_code: str
    is_recyclable: bool
    recyclability_reason: Optional[str]
    disposal_method: Optional[str]
    recycling_instructions: Optional[str]
    bounding_boxes: Optional[List[dict]]
    xai_explanation: Optional[dict]
    estimated_value: Optional[float]
    carbon_saved: Optional[float]
    environmental_impact: Optional[str]
    reuse_ideas: Optional[str]
    diy_ideas: Optional[str]
    latitude: Optional[float]
    longitude: Optional[float]
    city: Optional[str]
    state: Optional[str]
    country: Optional[str]
    device_type: Optional[str]
    source: Optional[str]
    status: str
    green_points_awarded: int
    created_at: datetime
    detected: bool = True
    no_detection_reason: Optional[str] = None
    no_detection_message: Optional[str] = None
    processing_time_ms: Optional[float] = None
    model_info: Optional[dict] = None
    saved_to_db: bool = True
    matched_companies: Optional[List[dict]] = None

    class Config:
        from_attributes = True


class DetectionCreate(BaseModel):
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    device_type: Optional[str] = None
    source: str = "upload"


class DetectionListItem(BaseModel):
    id: uuid.UUID
    object_name: str
    waste_category: str
    confidence_score: float
    color_code: str
    is_recyclable: bool
    thumbnail_url: Optional[str]
    city: Optional[str]
    green_points_awarded: int
    estimated_value: Optional[float] = None
    carbon_saved: Optional[float] = 0.0
    raw_predictions: Optional[dict] = None
    created_at: datetime

    class Config:
        from_attributes = True


class DetectionList(BaseModel):
    items: List[DetectionListItem]
    total: int
    page: int
    per_page: int
    pages: int


class FeedbackCreate(BaseModel):
    is_correct: bool
    correct_category: Optional[str] = None
    rating: Optional[int] = Field(None, ge=1, le=5)
    comment: Optional[str] = None


class VideoFrameResult(BaseModel):
    detections: List[dict]
    frame_id: int
    processing_time_ms: float
    raw_candidates_count: int = 0
    ignored_objects: Optional[List[dict]] = None
    no_detection_reason: Optional[str] = None
    no_detection_message: Optional[str] = None
    model_info: Optional[dict] = None
