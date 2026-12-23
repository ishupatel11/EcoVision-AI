import time
import uuid
import base64
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, BackgroundTasks, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc, or_
from datetime import datetime
from loguru import logger

from app.config import settings
from app.database import get_db
from app.models.detection import Detection, DetectionStatus, WasteCategory
from app.models.analytics import UserFeedback, GreenPointsLog, RecyclingCenter
from app.models.notification import Notification
from app.models.requirement import CompanyRequirement, RequirementStatus
from app.models.user import User
from app.schemas.detection import (
    DetectionResponse, DetectionList, DetectionListItem,
    FeedbackCreate, VideoFrameResult, CircularEconomyInfo,
)
from app.utils.auth import get_current_user, get_optional_user
from app.utils.validators import validate_image, validate_coordinates
from app.services.yolo_service import yolo_service, WASTE_CATEGORIES
from app.services.ai_service import ai_service
from app.services.storage_service import storage_service
from app.services.geo_service import geo_service
from app.services.notification_service import notification_service
from app.services.websocket_manager import ws_manager
from app.utils.report_generator import generate_csv_report

router = APIRouter(prefix="/detect", tags=["Detection"])


async def _evaluate_badges_and_notify(user: User, detection: Detection, db: AsyncSession):
    unlocked_badges = list(user.badges or [])
    unlocked_slugs = [b.get("slug") if isinstance(b, dict) else str(b) for b in unlocked_badges]
    new_badge = None

    if user.total_detections >= 1 and "first_scan" not in unlocked_slugs:
        new_badge = {
            "slug": "first_scan",
            "name": "First Step Eco Pioneer",
            "description": "Scanned your very first item for recycling!",
            "icon": "🌱",
            "unlocked_at": datetime.utcnow().isoformat()
        }
    elif user.total_co2_saved >= 0.01 and "co2_hero" not in unlocked_slugs:
        new_badge = {
            "slug": "co2_hero",
            "name": "Carbon Champion",
            "description": "Saved over 0.01 MT of CO2 emissions!",
            "icon": "⚡",
            "unlocked_at": datetime.utcnow().isoformat()
        }
    elif user.green_points >= 100 and "points_master" not in unlocked_slugs:
        new_badge = {
            "slug": "points_master",
            "name": "Green Points Master",
            "description": "Accumulated over 100 Green Points!",
            "icon": "🏆",
            "unlocked_at": datetime.utcnow().isoformat()
        }

    if new_badge:
        unlocked_badges.append(new_badge)
        user.badges = unlocked_badges

        # Create notification
        notif = Notification(
            user_id=user.id,
            title=f"Badge Unlocked: {new_badge['name']}",
            message=new_badge["description"],
            type="badge",
            link="/profile"
        )
        db.add(notif)
        await ws_manager.send_personal_event(str(user.id), "BADGE_UNLOCKED", new_badge)


async def _update_user_stats(user: User, detection: Detection, db: AsyncSession):
    user.total_detections += 1
    user.total_co2_saved += detection.carbon_saved or 0.0
    user.green_points += detection.green_points_awarded
    
    # Eco Score calculation formula
    user.eco_score = round(min(100.0, (user.green_points * 0.5) + (user.total_co2_saved * 2.0)), 1)

    # Recalculate recycling rate
    result = await db.execute(
        select(func.count()).where(Detection.user_id == user.id, Detection.is_recyclable == True)
    )
    recyclable_count = result.scalar() or 0
    user.recycling_rate = (recyclable_count / user.total_detections * 100) if user.total_detections > 0 else 0.0

    log = GreenPointsLog(
        user_id=user.id,
        detection_id=detection.id,
        points=detection.green_points_awarded,
        reason=f"Detected {detection.object_name}",
        balance_after=user.green_points,
    )
    db.add(log)

    # General Notification
    notif = Notification(
        user_id=user.id,
        title=f"Scan Complete: {detection.object_name}",
        message=f"Earned +{detection.green_points_awarded} Green Points! CO2 saved: {detection.carbon_saved or 0} MT",
        type="detection",
        link="/dashboard"
    )
    db.add(notif)

    await _evaluate_badges_and_notify(user, detection, db)


@router.get("/model-info")
async def get_model_info():
    """Return actual loaded YOLOv8 + CLIP model metadata, supported vs missing categories, and DB type."""
    from app.database import is_sqlite

    info = yolo_service.get_model_info()
    info["database_type"] = "sqlite" if is_sqlite else "postgresql"
    info["openrouter_configured"] = ai_service.has_vision_api_key
    info["vision_provider"] = ai_service.provider
    info["lightweight_ai_mode"] = settings.LIGHTWEIGHT_AI_MODE
    return info


@router.post("/image", response_model=DetectionResponse, status_code=201)
async def detect_image(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    latitude: Optional[str] = Form(default=None),
    longitude: Optional[str] = Form(default=None),
    device_type: Optional[str] = Form(default=None),
    current_user: Optional[User] = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    image_bytes = await validate_image(file)
    lat_val, lng_val = validate_coordinates(latitude, longitude)
    dev_type_val = device_type if isinstance(device_type, str) else None

    logger.info(f"[DETECT /image] Received upload: filename='{file.filename}', size={len(image_bytes)} bytes")

    start_time = time.time()
    detection_source = "yolo"

    if ai_service.has_vision_api_key:
        ai_vision_res = await ai_service.analyze_waste_image(image_bytes)
    else:
        ai_vision_res = {"success": False}

    if ai_vision_res.get("success") and ai_vision_res.get("detection"):
        detection_source = f"{ai_service.provider}:{ai_vision_res.get('model_used')}"
        d = ai_vision_res["detection"]
        waste_cat = d.get("waste_category") or "unknown"
        if waste_cat == "none" or waste_cat not in WasteCategory.__members__:
            waste_cat = "unknown"
        is_detected = bool(d.get("detected", True)) and waste_cat != "unknown"
        cat_meta = WASTE_CATEGORIES.get(waste_cat, WASTE_CATEGORIES["unknown"])

        d_obj = d.get("object_name")
        if not d_obj or str(d_obj).lower() in ("none", "null", "unknown", ""):
            d_obj = cat_meta.get("display_name", "No Recognized Waste Item Detected")

        detection_result = {
            "detected": is_detected,
            "object_name": d_obj,
            "waste_category": waste_cat,
            "confidence_score": round(float(d.get("confidence_score", 0.0)), 4) if is_detected else 0.0,
            "color_code": cat_meta.get("color_code", "YELLOW"),
            "is_recyclable": bool(d.get("is_recyclable", cat_meta.get("is_recyclable", False))) if is_detected else False,
            "recyclability_reason": d.get("recyclability_reason") or cat_meta.get("recyclability_reason", ""),
            "disposal_method": d.get("disposal_method") or cat_meta.get("disposal_method", ""),
            "recycling_instructions": cat_meta.get("recycling_instructions", ""),
            "carbon_saved": float(d.get("carbon_saved") if d.get("carbon_saved") is not None else cat_meta.get("carbon_saved_kg_per_unit", 0.0)) if is_detected else 0.0,
            "estimated_value": float(d.get("estimated_value") if d.get("estimated_value") is not None else cat_meta.get("estimated_value_inr", 0.0)) if is_detected else 0.0,
            "bounding_boxes": [],
            "raw_detections": [],
            "xai_explanation": {
                "reasoning": d.get("reasoning") or d.get("recyclability_reason") or cat_meta.get("recyclability_reason", ""),
                "feature_importance": [],
                "possible_mistakes": [],
                "heatmap_b64": "",
            },
            "circular_economy": {
                "environmental_impact": cat_meta.get("environmental_impact", ""),
                "reuse_ideas": d.get("reuse_ideas") or cat_meta.get("reuse_ideas", []),
                "diy_ideas": d.get("diy_ideas") or cat_meta.get("diy_ideas", []),
            },
            "no_detection_reason": None if is_detected else "no_object_in_frame",
            "no_detection_message": None if is_detected else "No waste item detected in the uploaded image.",
            "processing_time_ms": round((time.time() - start_time) * 1000, 2),
            "model_info": yolo_service.get_model_info(),
        }
    else:
        if settings.LIGHTWEIGHT_AI_MODE and yolo_service._model is None:
            err_detail = ai_vision_res.get("error") or "Vision API is not configured or unavailable in lightweight mode."
            err_status = 429 if ai_vision_res.get("status_code") == 429 else 503
            raise HTTPException(status_code=err_status, detail=err_detail)
        try:
            detection_result = yolo_service.detect_image(image_bytes)
        except Exception as e:
            logger.exception(f"[DETECT /image] YOLO inference failed: {e}")
            raise HTTPException(status_code=500, detail=f"AI model inference failed: {str(e)}")
        if detection_result.get("waste_category") == "none" or detection_result.get("waste_category") not in WasteCategory.__members__:
            detection_result["waste_category"] = "unknown"

    is_detected = bool(detection_result.get("detected", False)) and detection_result["waste_category"] not in ("unknown", "none")
    elapsed_ms = detection_result.get("processing_time_ms") or round((time.time() - start_time) * 1000, 2)
    logger.info(
        f"[DETECT /image] source={detection_source} detected={is_detected} "
        f"object='{detection_result['object_name']}' category='{detection_result['waste_category']}' "
        f"conf={detection_result['confidence_score']:.4f} time={elapsed_ms}ms "
        f"raw_count={len(detection_result.get('raw_detections', []))} "
        f"reason={detection_result.get('no_detection_reason')}"
    )

    # Storage
    storage_result = await storage_service.upload_image(image_bytes)
    image_url = storage_result.get("url", "")
    thumbnail_url = storage_result.get("thumbnail_url")

    annotated_url = None
    if detection_result.get("annotated_image_b64"):
        annotated_bytes = base64.b64decode(detection_result["annotated_image_b64"])
        annotated_url = await storage_service.upload_annotated_image(annotated_bytes, str(uuid.uuid4()))

    ce = detection_result.get("circular_economy", {})

    if not is_detected:
        return DetectionResponse(
            id=uuid.uuid4(),
            user_id=current_user.id if current_user else None,
            image_url=image_url,
            thumbnail_url=thumbnail_url,
            annotated_image_url=annotated_url,
            object_name=detection_result["object_name"],
            waste_category="unknown",
            confidence_score=0.0,
            color_code=detection_result.get("color_code", "YELLOW"),
            is_recyclable=False,
            recyclability_reason=detection_result.get("no_detection_message") or detection_result.get("recyclability_reason"),
            disposal_method=detection_result.get("disposal_method"),
            recycling_instructions=detection_result.get("recycling_instructions"),
            bounding_boxes=[],
            xai_explanation=detection_result.get("xai_explanation"),
            estimated_value=0.0,
            carbon_saved=0.0,
            environmental_impact=ce.get("environmental_impact"),
            reuse_ideas="",
            diy_ideas="",
            latitude=lat_val,
            longitude=lng_val,
            city="",
            state="",
            country="",
            device_type=dev_type_val,
            source="upload",
            status="processed",
            green_points_awarded=0,
            created_at=datetime.utcnow(),
            detected=False,
            no_detection_reason=detection_result.get("no_detection_reason"),
            no_detection_message=detection_result.get("no_detection_message"),
            processing_time_ms=elapsed_ms,
            model_info=detection_result.get("model_info"),
            saved_to_db=False,
            matched_companies=[],
        )

    city, state, country = "", "", ""
    if lat_val and lng_val:
        geo = await geo_service.reverse_geocode(lat_val, lng_val)
        city = geo.get("city", "")
        state = geo.get("state", "")
        country = geo.get("country", "")

    green_points = yolo_service.calculate_green_points(
        detection_result["waste_category"],
        detection_result["confidence_score"],
    )

    matched_companies = []
    try:
        from app.api.requirement import CATEGORY_MAPPING
        target_cats = CATEGORY_MAPPING.get(detection_result["waste_category"], [detection_result["waste_category"]])
        comp_res = await db.execute(
            select(CompanyRequirement)
            .where(
                CompanyRequirement.status == RequirementStatus.active,
                func.lower(CompanyRequirement.waste_category).in_([c.lower() for c in target_cats]),
            )
            .order_by(desc(CompanyRequirement.price_per_ton))
            .limit(10)
        )
        for req in comp_res.scalars().all():
            matched_companies.append({
                "requirement_id": str(req.id),
                "company_name": req.company_name,
                "waste_category": req.waste_category,
                "price_per_ton": req.price_per_ton,
                "city": req.city,
            })
    except Exception as e:
        logger.warning(f"[DETECT /image] Company match lookup failed: {e}")

    raw_predictions_meta = {
        "source": detection_result.get("detection_source", detection_source),
        "processing_time_ms": elapsed_ms,
        "model_type": (detection_result.get("model_info") or {}).get("model_type"),
        "is_custom_trained": (detection_result.get("model_info") or {}).get("is_custom_trained", False),
        "raw_detections": detection_result.get("raw_detections", [])[:20],
        "clip_predictions": detection_result.get("clip_predictions", []),
        "matched_companies": matched_companies,
    }

    detection = Detection(
        user_id=current_user.id if current_user else None,
        image_url=image_url,
        thumbnail_url=thumbnail_url,
        annotated_image_url=annotated_url,
        object_name=detection_result["object_name"],
        waste_category=detection_result["waste_category"],
        confidence_score=detection_result["confidence_score"],
        color_code=detection_result["color_code"],
        is_recyclable=detection_result["is_recyclable"],
        recyclability_reason=detection_result.get("recyclability_reason"),
        disposal_method=detection_result.get("disposal_method"),
        recycling_instructions=detection_result.get("recycling_instructions"),
        bounding_boxes=detection_result.get("bounding_boxes", []),
        raw_predictions=raw_predictions_meta,
        xai_explanation=detection_result.get("xai_explanation"),
        estimated_value=detection_result.get("estimated_value"),
        carbon_saved=detection_result.get("carbon_saved"),
        environmental_impact=ce.get("environmental_impact"),
        reuse_ideas=", ".join(ce.get("reuse_ideas", [])) if isinstance(ce.get("reuse_ideas"), list) else str(ce.get("reuse_ideas", "")),
        diy_ideas=", ".join(ce.get("diy_ideas", [])) if isinstance(ce.get("diy_ideas"), list) else str(ce.get("diy_ideas", "")),
        latitude=lat_val,
        longitude=lng_val,
        city=city,
        state=state,
        country=country,
        device_type=dev_type_val,
        source="upload",
        status=DetectionStatus.processed,
        green_points_awarded=green_points,
    )
    db.add(detection)
    await db.flush()
    await db.refresh(detection)

    if current_user:
        await _update_user_stats(current_user, detection, db)

    await db.commit()
    await db.refresh(detection)

    if current_user:
        await db.refresh(current_user)

        payload = {
            "detection_id": str(detection.id),
            "object_name": detection.object_name,
            "green_points": current_user.green_points,
            "total_co2_saved": current_user.total_co2_saved,
            "eco_score": current_user.eco_score,
            "points_awarded": green_points,
        }
        await ws_manager.send_personal_event(str(current_user.id), "DETECTION_PROCESSED", payload)
        await ws_manager.broadcast_event("LEADERBOARD_UPDATED", {"user_id": str(current_user.id)})

        background_tasks.add_task(
            notification_service.send_detection_report,
            current_user.email,
            current_user.full_name,
            detection.object_name,
            detection.is_recyclable,
            detection.carbon_saved or 0.0,
            green_points,
        )

    resp = DetectionResponse.model_validate(detection)
    resp.detected = True
    resp.processing_time_ms = elapsed_ms
    resp.model_info = detection_result.get("model_info")
    resp.saved_to_db = True
    resp.matched_companies = matched_companies
    return resp


@router.post("/video-frame", response_model=VideoFrameResult)
async def detect_video_frame(
    file: UploadFile = File(...),
    frame_id: int = Form(0),
):
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Empty frame received")

    if not settings.LIGHTWEIGHT_AI_MODE and yolo_service._model is not None:
        try:
            result = yolo_service.detect_video_frame(content)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        except Exception as e:
            logger.exception(f"[DETECT /video-frame] Inference error on frame {frame_id}: {e}")
            raise HTTPException(status_code=500, detail=f"Frame inference failed: {str(e)}")

        return VideoFrameResult(
            detections=result["detections"],
            frame_id=frame_id,
            processing_time_ms=result["processing_time_ms"],
            raw_candidates_count=result.get("raw_candidates_count", 0),
            ignored_objects=result.get("ignored_objects"),
            no_detection_reason=result.get("no_detection_reason"),
            no_detection_message=result.get("no_detection_message"),
            model_info=result.get("model_info"),
        )

    start_ms = time.time()
    if ai_service.has_vision_api_key:
        vision_res = await ai_service.analyze_waste_image(content, allow_fallback=False)
        d = vision_res.get("detection") if vision_res.get("success") else None
        detections = []
        reason = "rate_limited" if vision_res.get("status_code") == 429 else "no_object_in_frame"
        message = (
            "Cloud AI quota busy — click 'Take Photo & Classify' to scan."
            if vision_res.get("status_code") == 429
            else "No waste item detected in frame."
        )
        if d and d.get("detected") and d.get("waste_category") not in (None, "none", "unknown"):
            cat = d["waste_category"]
            meta = WASTE_CATEGORIES.get(cat, WASTE_CATEGORIES["unknown"])
            conf = float(d.get("confidence_score") or 0.85)
            obj_name = d.get("object_name") or meta["display_name"]
            detections.append({
                "x1_norm": 0.08,
                "y1_norm": 0.08,
                "x2_norm": 0.92,
                "y2_norm": 0.92,
                "class_name": obj_name,
                "category": cat,
                "confidence": round(conf, 4),
                "color_code": meta["color_code"],
                "is_recyclable": bool(d.get("is_recyclable", meta["is_recyclable"])),
                "display_name": obj_name,
            })
            reason = None
            message = None
        return VideoFrameResult(
            detections=detections,
            frame_id=frame_id,
            processing_time_ms=round((time.time() - start_ms) * 1000, 2),
            raw_candidates_count=len(detections),
            ignored_objects=[],
            no_detection_reason=reason,
            no_detection_message=message,
            model_info=yolo_service.get_model_info(),
        )

    return VideoFrameResult(
        detections=[],
        frame_id=frame_id,
        processing_time_ms=round((time.time() - start_ms) * 1000, 2),
        raw_candidates_count=0,
        ignored_objects=[],
        no_detection_reason="vision_not_configured",
        no_detection_message="Configure GEMINI_API_KEY / OPENROUTER_API_KEY or run with local PyTorch models.",
        model_info=yolo_service.get_model_info(),
    )


@router.get("/history", response_model=DetectionList)
async def get_history(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    category: Optional[str] = None,
    recyclable: Optional[bool] = None,
    search: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Strict user data isolation
    query = select(Detection).where(Detection.user_id == current_user.id)
    if category:
        query = query.where(Detection.waste_category == category)
    if recyclable is not None:
        query = query.where(Detection.is_recyclable == recyclable)
    if search:
        query = query.where(
            or_(
                Detection.object_name.ilike(f"%{search}%"),
                Detection.city.ilike(f"%{search}%")
            )
        )

    count_query = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_query)).scalar() or 0

    query = query.order_by(desc(Detection.created_at)).offset((page - 1) * per_page).limit(per_page)
    result = await db.execute(query)
    items = result.scalars().all()

    return DetectionList(
        items=[DetectionListItem.model_validate(d) for d in items],
        total=total,
        page=page,
        per_page=per_page,
        pages=(total + per_page - 1) // per_page,
    )


@router.get("/export/csv")
async def export_history_csv(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Detection).where(Detection.user_id == current_user.id).order_by(Detection.created_at.desc())
    )
    detections = result.scalars().all()
    csv_data = generate_csv_report(current_user, detections)
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=ecovision_history_{current_user.username}.csv"}
    )


@router.get("/{detection_id}", response_model=DetectionResponse)
async def get_detection(
    detection_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Detection).where(Detection.id == detection_id, Detection.user_id == current_user.id)
    )
    detection = result.scalar_one_or_none()
    if not detection:
        raise HTTPException(status_code=404, detail="Detection not found")
    return DetectionResponse.model_validate(detection)


@router.delete("/{detection_id}", status_code=200)
async def delete_detection(
    detection_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Detection).where(Detection.id == detection_id))
    detection = result.scalar_one_or_none()
    if not detection:
        raise HTTPException(status_code=404, detail="Detection not found")
    if detection.user_id != current_user.id and current_user.role.value != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")
    await db.delete(detection)
    await db.commit()
    return {"message": "Detection deleted successfully"}


@router.post("/{detection_id}/feedback", status_code=201)
async def submit_feedback(
    detection_id: uuid.UUID,
    feedback: FeedbackCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Detection).where(Detection.id == detection_id))
    detection = result.scalar_one_or_none()
    if not detection:
        raise HTTPException(status_code=404, detail="Detection not found")

    fb = UserFeedback(
        detection_id=detection_id,
        user_id=current_user.id,
        is_correct=feedback.is_correct,
        correct_category=feedback.correct_category,
        rating=feedback.rating,
        comment=feedback.comment,
    )
    db.add(fb)
    await db.commit()
    return {"message": "Feedback submitted. Thank you for helping improve accuracy!"}


@router.get("/{detection_id}/recycling-centers")
async def get_recycling_centers(
    detection_id: uuid.UUID,
    radius_km: float = Query(10.0, ge=1.0, le=50.0),
    current_user: Optional[User] = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Detection).where(Detection.id == detection_id))
    detection = result.scalar_one_or_none()
    if not detection:
        raise HTTPException(status_code=404, detail="Detection not found")

    lat = detection.latitude or (current_user.latitude if current_user else None)
    lng = detection.longitude or (current_user.longitude if current_user else None)

    if not lat or not lng:
        return {"centers": [], "message": "Location not available"}

    centers = await geo_service.get_nearby_recycling_centers(
        lat, lng, radius_km, detection.waste_category.value, db
    )
    return {"centers": centers, "total": len(centers)}


@router.get("/{detection_id}/circular-economy", response_model=CircularEconomyInfo)
async def get_circular_economy(detection_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Detection).where(Detection.id == detection_id))
    detection = result.scalar_one_or_none()
    if not detection:
        raise HTTPException(status_code=404, detail="Detection not found")
    cat_str = detection.waste_category.value if hasattr(detection.waste_category, "value") else str(detection.waste_category)
    info = yolo_service.get_circular_economy_info(cat_str)
    return CircularEconomyInfo(**info)