import io
from typing import Any
from PIL import Image
from fastapi import HTTPException, UploadFile, status
from app.config import settings

ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp", "bmp"}


async def validate_image(file: UploadFile) -> bytes:
    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File must have a filename"
        )

    ext = file.filename.split(".")[-1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file extension '.{ext}'. Allowed: {', '.join(ALLOWED_EXTENSIONS)}"
        )

    content = await file.read()
    max_bytes = settings.MAX_IMAGE_SIZE_MB * 1024 * 1024
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File size exceeds maximum limit of {settings.MAX_IMAGE_SIZE_MB}MB"
        )

    try:
        img = Image.open(io.BytesIO(content))
        img.verify()
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File content is not a valid decodable image"
        )

    return content


def validate_coordinates(lat: Any = None, lng: Any = None) -> tuple[float | None, float | None]:
    lat_val, lng_val = None, None
    try:
        if lat is not None and str(lat).lower().strip() not in ("undefined", "null", "none", "", "nan"):
            parsed_lat = float(lat)
            if -90 <= parsed_lat <= 90:
                lat_val = parsed_lat
        if lng is not None and str(lng).lower().strip() not in ("undefined", "null", "none", "", "nan"):
            parsed_lng = float(lng)
            if -180 <= parsed_lng <= 180:
                lng_val = parsed_lng
    except Exception:
        pass
    return lat_val, lng_val
