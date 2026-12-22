from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Response, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete, update
from typing import List, Optional
import asyncio
import uuid
import os
import shutil

from pydantic import BaseModel, EmailStr
from app.database import get_db
from app.models.user import User, UserRole
from app.models.detection import Detection
from app.models.favorite import FavoriteCenter
from app.models.notification import Notification
from app.models.analytics import RecyclingCenter
from app.models.requirement import WastePickupRequest, CompanyRequirement, RequirementStatus
from app.schemas.user import UserResponse, FavoriteCenterResponse, FavoriteCenterCreate, NotificationResponse
from app.utils.auth import get_current_user
from app.utils.report_generator import generate_csv_report, generate_text_summary_report, generate_pdf_report, generate_pickup_certificate_pdf

router = APIRouter(prefix="/user", tags=["User Profile & Settings"])

class NewsletterSubscribeSchema(BaseModel):
    email: EmailStr

SUBSCRIBED_NEWSLETTER_EMAILS = set()

@router.post("/subscribe-newsletter")
async def subscribe_newsletter(payload: NewsletterSubscribeSchema):
    """Real-time endpoint to subscribe email to AI Sustainability Movement newsletter."""
    email_clean = payload.email.lower().strip()
    if email_clean in SUBSCRIBED_NEWSLETTER_EMAILS:
        return {
            "status": "already_subscribed",
            "message": f"'{email_clean}' is already subscribed to the AI Sustainability Movement! 🌿"
        }
    
    SUBSCRIBED_NEWSLETTER_EMAILS.add(email_clean)
    return {
        "status": "success",
        "message": f"Thank you! '{email_clean}' has been subscribed to EcoVision AI Sustainability updates! 🌿"
    }


class UpdateCompanyDocsSchema(BaseModel):
    company_name: Optional[str] = None
    gst_number: Optional[str] = None
    business_type: Optional[str] = None
    business_license_url: Optional[str] = None
    pollution_certificate_url: Optional[str] = None


@router.post("/company-verification-docs")
async def update_company_verification_docs(
    payload: UpdateCompanyDocsSchema,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Company user endpoint to submit/re-upload updated verification documents for Super Admin review."""
    if current_user.role != "company" and getattr(current_user.role, 'value', str(current_user.role)) != "company":
        raise HTTPException(status_code=403, detail="Only registered recycling enterprises can submit verification documents.")

    if payload.company_name:
        current_user.company_name = payload.company_name
    if payload.gst_number:
        current_user.gst_number = payload.gst_number
    if payload.business_type:
        current_user.business_type = payload.business_type
    if payload.business_license_url:
        current_user.business_license_url = payload.business_license_url
    if payload.pollution_certificate_url:
        current_user.pollution_certificate_url = payload.pollution_certificate_url

    # Reset status to pending_verification when updated docs submitted
    current_user.verification_status = "pending_verification"
    current_user.verification_notes = f"Updated compliance documents submitted by {current_user.company_name or 'enterprise'}. Pending Super Admin audit."
    
    # Save Notification record
    notif = Notification(
        user_id=current_user.id,
        title="Documents Submitted for Re-Audit",
        message="Your updated compliance documents have been submitted to Super Admin for audit.",
        type="verification",
        link="/company/verification"
    )
    db.add(notif)

    await db.commit()
    await db.refresh(current_user)

    # Broadcast WebSocket update to company & admin
    from app.services.websocket_manager import ws_manager
    event_data = {
        "company_id": str(current_user.id),
        "status": current_user.verification_status,
        "message": "Updated compliance documents submitted for Super Admin audit.",
        "notes": current_user.verification_notes,
    }
    await ws_manager.send_personal_event(str(current_user.id), "verification_status_update", event_data)
    await ws_manager.broadcast_event("verification_status_update", event_data)

    return {
        "message": "Compliance documents successfully updated and submitted for Super Admin review! 📄",
        "verification_status": current_user.verification_status,
        "user": UserResponse.model_validate(current_user)
    }


from app.services.geo_service import geo_service, resolve_city_coordinates

@router.get("/recycling-centers")
async def list_public_recycling_centers(
    city: Optional[str] = None,
    country: Optional[str] = None,
    latitude: Optional[float] = Query(None),
    longitude: Optional[float] = Query(None),
    waste_category: Optional[str] = Query(None),
    facility_kind: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db)
):
    query = select(RecyclingCenter).where(RecyclingCenter.is_active == True)
    if country:
        query = query.where(RecyclingCenter.country.ilike(f"%{country}%"))
    if city:
        query = query.where(RecyclingCenter.city.ilike(f"%{city}%"))

    result = await db.execute(query)
    centers = result.scalars().all()

    user_lat = latitude
    user_lng = longitude
    if (user_lat is None or user_lng is None) and city:
        city_coords = resolve_city_coordinates(city)
        if city_coords:
            user_lat, user_lng = city_coords

    def _format_hours(opening_hours: Optional[dict]) -> str:
        if not opening_hours or not isinstance(opening_hours, dict):
            return "Mon - Sat: 9:00 AM - 6:00 PM"
        mon = opening_hours.get("monday")
        sat = opening_hours.get("saturday")
        if mon and sat:
            return f"Mon-Fri: {mon} · Sat: {sat}"
        if mon:
            return f"Mon-Fri: {mon}"
        return "Mon - Sat: 9:00 AM - 6:00 PM"

    def _extract_company_categories(business_type: Optional[str], company_name: Optional[str], req_cats: List[str]) -> List[str]:
        cats: List[str] = []
        for rc in req_cats:
            norm = (rc or "").strip().lower()
            if norm and norm not in cats:
                cats.append(norm)

        info = f"{business_type or ''} {company_name or ''}".lower()
        keyword_map = [
            ("metal", ["metal", "lead", "alloy", "smelt", "aluminium", "aluminum", "steel", "scrap", "copper"]),
            ("e_waste", ["e-waste", "ewaste", "electronic", "it asset", "circuit", "pcb", "dismantl", "hazard", "effluent"]),
            ("battery", ["battery", "li-ion", "lithium", "lead-acid"]),
            ("plastic_bottle", ["plastic", "pet", "polymer", "pyrolysis", "ldpe", "hdpe"]),
            ("paper", ["paper", "pulp", "corrugated", "cardboard", "carton", "bagasse", "mill"]),
            ("organic_waste", ["organic", "compost", "solid waste", "biomedical", "carbon", "co2", "mrf", "facility", "waste-to-energy"]),
            ("clothes", ["textile", "clothes", "fabric", "garment", "apparel"]),
            ("glass", ["glass", "silica"]),
        ]
        for cat_id, kws in keyword_map:
            if any(kw in info for kw in kws) and cat_id not in cats:
                cats.append(cat_id)

        if not cats:
            cats = ["plastic_bottle", "paper", "metal"]
        return cats

    response_items = []
    if facility_kind in (None, "", "all", "depot"):
        for c in centers:
            dist = None
            if user_lat is not None and user_lng is not None and c.latitude is not None and c.longitude is not None:
                dist = round(geo_service.haversine(user_lat, user_lng, c.latitude, c.longitude), 1)

            cats = list(c.accepted_categories or [])
            if waste_category and waste_category != "all" and waste_category not in cats:
                continue

            response_items.append({
                "id": str(c.id),
                "name": c.name,
                "address": c.address,
                "latitude": c.latitude,
                "longitude": c.longitude,
                "city": c.city,
                "state": c.state,
                "country": c.country or "India",
                "center_type": (c.center_type or "Recycling Drop-off Hub").replace("_", " ").title(),
                "facility_kind": "depot",
                "is_verified": bool(c.is_verified),
                "gst_verified": False,
                "accepted_categories": cats,
                "phone": c.phone,
                "website": c.website,
                "hours": _format_hours(c.opening_hours),
                "rating": c.rating or 4.8,
                "distance_km": dist,
                "ecoScoreMultiplier": "+50 Eco Points (Verified Hub)",
                "acceptedTypes": [cat.replace('_', ' ').title() for cat in cats],
                "status": "Drop-off Hub · Open",
                "pickup_available": False,
                "top_price_per_ton": None,
                "primary_requirement_id": None,
                "active_requirements": [],
            })

    if facility_kind in (None, "", "all", "company"):
        # Load active requirements in a single query to avoid N+1 lookups
        req_stmt = select(CompanyRequirement).where(CompanyRequirement.status == RequirementStatus.active)
        req_res = await db.execute(req_stmt)
        all_reqs = req_res.scalars().all()

        reqs_by_company_id: dict[str, list] = {}
        reqs_by_company_name: dict[str, list] = {}
        for r in all_reqs:
            if r.company_id:
                reqs_by_company_id.setdefault(str(r.company_id), []).append(r)
            if r.company_name:
                reqs_by_company_name.setdefault(r.company_name.strip().lower(), []).append(r)

        comp_query = select(User).where(
            User.role == UserRole.company,
            User.is_active == True,
            User.verification_status == "approved",
        )
        if city:
            comp_query = comp_query.where(User.city.ilike(f"%{city}%"))
        comp_result = await db.execute(comp_query)
        comp_users = comp_result.scalars().all()

        for u in comp_users:
            lat = u.latitude
            lng = u.longitude
            if lat is None or lng is None:
                coords = resolve_city_coordinates(u.city, str(u.id)) or (20.5937, 78.9629)
                lat, lng = coords[0], coords[1]

            dist = None
            if user_lat is not None and user_lng is not None:
                dist = round(geo_service.haversine(user_lat, user_lng, lat, lng), 1)

            c_name = u.company_name or u.username
            matched_reqs = reqs_by_company_id.get(str(u.id)) or reqs_by_company_name.get((c_name or "").strip().lower(), [])
            matched_reqs_sorted = sorted(matched_reqs, key=lambda r: r.price_per_ton or 0.0, reverse=True)

            cats = _extract_company_categories(
                u.business_type,
                c_name,
                [r.waste_category for r in matched_reqs_sorted if r.waste_category],
            )
            if waste_category and waste_category != "all" and waste_category not in cats:
                continue

            active_reqs_payload = [
                {
                    "id": str(r.id),
                    "waste_category": r.waste_category,
                    "waste_type_title": r.waste_type_title,
                    "quantity_required_ton": r.quantity_required_ton,
                    "price_per_ton": r.price_per_ton,
                    "currency": r.currency or "INR",
                    "pickup_available": bool(r.pickup_available),
                    "description": r.description,
                }
                for r in matched_reqs_sorted
            ]
            top_req = active_reqs_payload[0] if active_reqs_payload else None
            avg_rating = max((r.rating or 4.8 for r in matched_reqs_sorted), default=4.8)

            response_items.append({
                "id": f"comp_{u.id}",
                "name": c_name,
                "address": u.address or f"{u.city}, {u.state or 'India'}, India",
                "latitude": lat,
                "longitude": lng,
                "city": u.city or "India",
                "state": u.state or "India",
                "country": u.country or "India",
                "center_type": u.business_type or "Authorized Recycling Plant",
                "facility_kind": "company",
                "is_verified": bool(u.is_verified),
                "gst_verified": bool(u.gst_number),
                "accepted_categories": cats,
                "phone": u.phone or "+91 98000 10000",
                "website": f"https://{u.username}.com",
                "hours": "Mon - Sat: 9:00 AM - 6:00 PM",
                "rating": round(float(avg_rating), 1),
                "distance_km": dist,
                "ecoScoreMultiplier": "+75 Eco Points (Verified Buyer)" if top_req else "+50 Eco Points (Verified Recycler)",
                "acceptedTypes": [cat.replace('_', ' ').title() for cat in cats],
                "status": "Verified Buyer · Active" if top_req else "Verified Recycling Plant",
                "pickup_available": any(r["pickup_available"] for r in active_reqs_payload) if active_reqs_payload else True,
                "top_price_per_ton": top_req["price_per_ton"] if top_req else None,
                "primary_requirement_id": top_req["id"] if top_req else None,
                "active_requirements": active_reqs_payload,
            })

    if user_lat is not None and user_lng is not None:
        response_items.sort(key=lambda x: (x["distance_km"] is None, x["distance_km"] if x["distance_km"] is not None else 9999))

    return response_items


from app.services.storage_service import storage_service


@router.post("/avatar", response_model=UserResponse)
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded image is empty")
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Avatar image must be under 5MB")

    upload_res = await storage_service.upload_image(content, folder="ecovision/avatars")
    current_user.avatar_url = upload_res["url"]
    await db.commit()
    await db.refresh(current_user)
    return UserResponse.model_validate(current_user)


@router.delete("/account", status_code=200)
async def delete_account(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    await db.delete(current_user)
    await db.commit()
    return {"message": "Account deleted successfully"}


@router.get("/report/csv")
async def download_report_csv(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Detection).where(Detection.user_id == current_user.id).order_by(Detection.created_at.desc())
    )
    detections = result.scalars().all()
    csv_content = generate_csv_report(current_user, detections)

    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=ecovision_report_{current_user.username}.csv"}
    )


@router.get("/report/summary")
async def download_report_summary(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Detection).where(Detection.user_id == current_user.id).order_by(Detection.created_at.desc())
    )
    detections = result.scalars().all()
    report_text = generate_text_summary_report(current_user, detections)

    return Response(
        content=report_text,
        media_type="text/plain",
        headers={"Content-Disposition": f"attachment; filename=ecovision_summary_{current_user.username}.txt"}
    )


@router.get("/report/pdf")
async def download_report_pdf(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Download official ReportLab PDF sustainability impact report."""
    result = await db.execute(
        select(Detection).where(Detection.user_id == current_user.id).order_by(Detection.created_at.desc())
    )
    detections = result.scalars().all()
    pdf_bytes = await asyncio.to_thread(generate_pdf_report, current_user, detections)

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=ecovision_sustainability_report_{current_user.username}.pdf"}
    )


@router.get("/report/pickup-pdf/{pickup_id}")
async def download_pickup_certificate_pdf(
    pickup_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Download official single pickup transaction certificate PDF."""
    result = await db.execute(
        select(WastePickupRequest).where(WastePickupRequest.id == pickup_id)
    )
    pickup = result.scalar_one_or_none()
    if not pickup:
        raise HTTPException(status_code=404, detail="Pickup transaction record not found")

    pdf_bytes = await asyncio.to_thread(generate_pickup_certificate_pdf, pickup, current_user)

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=EcoVision_Pickup_Certificate_{str(pickup_id)[:8]}.pdf"}
    )


@router.get("/report/pdf/{detection_id}")
async def download_single_scan_pdf(
    detection_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Download single AI scan result as official PDF report."""
    result = await db.execute(
        select(Detection).where(Detection.id == detection_id)
    )
    detection = result.scalar_one_or_none()
    detections = [detection] if detection else []

    pdf_bytes = await asyncio.to_thread(generate_pdf_report, current_user, detections)

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=ecovision_scan_report_{detection_id}.pdf"}
    )


# Favorites
@router.get("/favorites", response_model=List[FavoriteCenterResponse])
async def get_favorites(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(FavoriteCenter).where(FavoriteCenter.user_id == current_user.id)
    )
    return [FavoriteCenterResponse.model_validate(f) for f in result.scalars().all()]


@router.post("/favorites", response_model=FavoriteCenterResponse, status_code=201)
async def add_favorite(
    data: FavoriteCenterCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    fav = FavoriteCenter(
        user_id=current_user.id,
        center_id=data.center_id,
        notes=data.notes
    )
    db.add(fav)
    await db.commit()
    await db.refresh(fav)
    return FavoriteCenterResponse.model_validate(fav)


@router.delete("/favorites/{center_id}", status_code=200)
async def remove_favorite(
    center_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    await db.execute(
        delete(FavoriteCenter).where(
            FavoriteCenter.user_id == current_user.id,
            FavoriteCenter.center_id == center_id
        )
    )
    await db.commit()
    return {"message": "Favorite center removed"}


# Notifications
@router.get("/notifications", response_model=List[NotificationResponse])
async def get_notifications(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Notification).where(Notification.user_id == current_user.id).order_by(Notification.created_at.desc()).limit(50)
    )
    return [NotificationResponse.model_validate(n) for n in result.scalars().all()]


@router.put("/notifications/read-all", status_code=200)
async def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    await db.execute(
        update(Notification).where(Notification.user_id == current_user.id).values(is_read=True)
    )
    await db.commit()
    return {"message": "All notifications marked as read"}
