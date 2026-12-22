import asyncio
import cloudinary
import cloudinary.uploader
import cloudinary.api
import io
import base64
from loguru import logger

from app.config import settings

cloudinary.config(
    cloud_name=settings.CLOUDINARY_CLOUD_NAME,
    api_key=settings.CLOUDINARY_API_KEY,
    api_secret=settings.CLOUDINARY_API_SECRET,
    secure=True,
)


class StorageService:

    async def upload_image(self, image_bytes: bytes, folder: str = "ecovision/detections") -> dict:
        if not (settings.CLOUDINARY_CLOUD_NAME and settings.CLOUDINARY_API_KEY and settings.CLOUDINARY_API_SECRET):
            b64 = base64.b64encode(image_bytes).decode("utf-8")
            return {
                "url": f"data:image/jpeg;base64,{b64}",
                "thumbnail_url": None,
                "public_id": None,
            }
        try:
            def _upload_sync():
                res = cloudinary.uploader.upload(
                    image_bytes,
                    folder=folder,
                    resource_type="image",
                    transformation=[
                        {"quality": "auto:good", "fetch_format": "auto"},
                    ],
                )
                thumb = cloudinary.uploader.upload(
                    image_bytes,
                    folder=f"{folder}/thumbs",
                    transformation=[
                        {"width": 200, "height": 200, "crop": "fill", "quality": "auto:eco"},
                    ],
                )
                return res, thumb

            result, thumbnail = await asyncio.to_thread(_upload_sync)
            return {
                "url": result["secure_url"],
                "thumbnail_url": thumbnail["secure_url"],
                "public_id": result["public_id"],
                "width": result.get("width"),
                "height": result.get("height"),
            }
        except Exception as e:
            logger.warning(f"Cloudinary upload failed (using base64 data URL fallback): {e}")
            b64 = base64.b64encode(image_bytes).decode("utf-8")
            return {
                "url": f"data:image/jpeg;base64,{b64}",
                "thumbnail_url": None,
                "public_id": None,
            }

    async def upload_annotated_image(self, image_bytes: bytes, detection_id: str) -> str:
        if not (settings.CLOUDINARY_CLOUD_NAME and settings.CLOUDINARY_API_KEY and settings.CLOUDINARY_API_SECRET):
            b64 = base64.b64encode(image_bytes).decode("utf-8")
            return f"data:image/jpeg;base64,{b64}"
        try:
            result = await asyncio.to_thread(
                cloudinary.uploader.upload,
                image_bytes,
                folder="ecovision/annotated",
                public_id=f"annotated_{detection_id}",
                resource_type="image",
                overwrite=True,
            )
            return result["secure_url"]
        except Exception as e:
            logger.warning(f"Annotated image upload failed (using base64 fallback): {e}")
            b64 = base64.b64encode(image_bytes).decode("utf-8")
            return f"data:image/jpeg;base64,{b64}"

    async def delete_image(self, public_id: str) -> bool:
        try:
            await asyncio.to_thread(cloudinary.uploader.destroy, public_id)
            return True
        except Exception as e:
            logger.error(f"Cloudinary delete failed: {e}")
            return False


storage_service = StorageService()
