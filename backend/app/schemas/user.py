from pydantic import BaseModel, EmailStr, Field, validator
from typing import Optional, List, Dict, Any
from datetime import datetime
import uuid


class UserCreate(BaseModel):
    email: EmailStr
    username: Optional[str] = None
    full_name: str = Field(..., min_length=2, max_length=255)
    password: str = Field(..., min_length=8)
    phone: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    country: str = "India"
    # Company registration fields (optional — only set when role == "company")
    role: Optional[str] = None
    company_name: Optional[str] = None
    owner_name: Optional[str] = None
    business_type: Optional[str] = None
    gst_number: Optional[str] = None
    registration_number: Optional[str] = None
    business_license_url: Optional[str] = None
    pollution_certificate_url: Optional[str] = None
    address: Optional[str] = None

    @validator("username")
    def username_alphanumeric(cls, v):
        if v is not None:
            if not v.replace("_", "").replace("-", "").isalnum():
                raise ValueError("Username must be alphanumeric (underscores and hyphens allowed)")
            return v.lower()
        return v


class UserLogin(BaseModel):
    email: EmailStr
    password: str
    remember_me: Optional[bool] = False


class SocialLoginSchema(BaseModel):
    provider: str  # "google" or "apple"
    email: EmailStr
    full_name: Optional[str] = None
    avatar_url: Optional[str] = None
    role: Optional[str] = "user"


class UserResponse(BaseModel):
    id: uuid.UUID
    email: str
    username: str
    full_name: str
    phone: Optional[str] = None
    role: str
    is_active: bool
    is_verified: bool
    city: Optional[str] = None
    state: Optional[str] = None
    country: str = "India"
    green_points: int = 0
    eco_score: float = 0.0
    total_detections: int = 0
    total_co2_saved: float = 0.0
    recycling_rate: float = 0.0
    badges: Optional[List[Any]] = []
    avatar_url: Optional[str] = None
    bio: Optional[str] = None
    dark_mode_preference: bool = True
    language_preference: str = "en"
    notification_settings: Optional[Dict[str, Any]] = None
    created_at: datetime
    # Company-specific fields (populated when role == "company")
    company_name: Optional[str] = None
    owner_name: Optional[str] = None
    business_type: Optional[str] = None
    gst_number: Optional[str] = None
    registration_number: Optional[str] = None
    business_license_url: Optional[str] = None
    pollution_certificate_url: Optional[str] = None
    verification_status: Optional[str] = None
    verification_notes: Optional[str] = None
    verified_by: Optional[str] = None
    rejection_reason: Optional[str] = None
    suspension_reason: Optional[str] = None
    documents_verified: Optional[bool] = None

    class Config:
        from_attributes = True


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    country: Optional[str] = None
    bio: Optional[str] = None
    avatar_url: Optional[str] = None
    device_token: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    dark_mode_preference: Optional[bool] = None
    language_preference: Optional[str] = None
    notification_settings: Optional[Dict[str, Any]] = None


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8)


class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserResponse


class TokenData(BaseModel):
    user_id: Optional[str] = None
    role: Optional[str] = None


class PasswordReset(BaseModel):
    email: EmailStr


class PasswordResetConfirm(BaseModel):
    token: str
    new_password: str = Field(..., min_length=8)


class FavoriteCenterCreate(BaseModel):
    center_id: uuid.UUID
    notes: Optional[str] = None


class FavoriteCenterResponse(BaseModel):
    id: uuid.UUID
    center_id: uuid.UUID
    notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class NotificationResponse(BaseModel):
    id: uuid.UUID
    title: str
    message: str
    type: str
    is_read: bool
    link: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True
