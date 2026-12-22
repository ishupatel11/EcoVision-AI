from typing import Optional, List
from fastapi import APIRouter, Depends, UploadFile, File, Form
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User
from app.services.ai_service import ai_service
from app.utils.auth import get_optional_user
from app.utils.validators import validate_image

router = APIRouter(prefix="/ai", tags=["AI Features & OpenRouter Integration"])


class ChatMessage(BaseModel):
    sender: str
    text: str


class AIChatRequest(BaseModel):
    message: str = Field(..., description="User query or message to AI Assistant")
    chat_history: Optional[List[ChatMessage]] = Field(default=None, description="Previous messages")
    image_b64: Optional[str] = Field(default=None, description="Base64 encoded image string if uploading an image in chat")
    latitude: Optional[float] = Field(default=None, description="Optional user latitude for nearby hub lookup")
    longitude: Optional[float] = Field(default=None, description="Optional user longitude for nearby hub lookup")
    city: Optional[str] = Field(default=None, description="Optional user city name")


class AIChatResponse(BaseModel):
    success: bool
    response: str
    model_used: Optional[str] = None
    badge: Optional[str] = None


@router.get("/status")
async def ai_status():
    """Return live status of Ask Eco AI engines (OpenRouter LLM + Hybrid YOLOv8/CLIP + Circular DB)."""
    return ai_service.get_status()


@router.post("/chat", response_model=AIChatResponse)
async def ai_chat(
    request: AIChatRequest,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    """
    Send a prompt and optional image to Ask Eco AI (grounded in live Circular DB,
    Hybrid YOLOv8+CLIP Vision, and OpenRouter LLM when configured).
    """
    history_dicts = [m.model_dump() for m in request.chat_history] if request.chat_history else None
    res = await ai_service.generate_chat_response(
        user_message=request.message,
        chat_history=history_dicts,
        image_b64=request.image_b64,
        db=db,
        current_user=current_user,
        latitude=request.latitude,
        longitude=request.longitude,
        city=request.city,
    )
    return AIChatResponse(
        success=res.get("success", True),
        response=res.get("response", ""),
        model_used=res.get("model_used"),
        badge=res.get("badge"),
    )


@router.post("/analyze-image")
async def ai_analyze_image(
    file: UploadFile = File(...),
    prompt: Optional[str] = Form(None),
):
    """
    Upload an image for multimodal waste classification & circular economy advice.
    """
    image_bytes = await validate_image(file)
    result = await ai_service.analyze_waste_image(image_bytes=image_bytes, user_prompt=prompt)
    return result
