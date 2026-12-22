import math
import uuid
from typing import List, Optional
from datetime import datetime, timedelta
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, or_

from app.database import get_db
from app.models.requirement import CompanyRequirement, WastePickupRequest, RequirementStatus, PickupStatus
from app.models.user import User, UserRole
from app.utils.auth import get_current_user, get_optional_user
from app.services.websocket_manager import ws_manager
from app.services.cluster_service import assign_request_to_cluster

router = APIRouter(prefix="/requirements", tags=["Company Requirements & Waste Selling"])


# --- Pydantic Schemas ---
class CreateRequirementSchema(BaseModel):
    company_name: str
    company_logo: Optional[str] = None
    is_verified: bool = True
    rating: float = 4.8
    waste_category: str
    waste_type_title: str
    quantity_required_ton: float
    price_per_ton: float
    currency: str = "INR"
    pickup_available: bool = True
    expiry_days: int = 90
    description: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    city: Optional[str] = None
    state: Optional[str] = None
    country: Optional[str] = None


class PickupRequestSchema(BaseModel):
    requirement_id: Optional[str] = None
    company_name: Optional[str] = None
    detection_id: Optional[str] = None
    waste_category: str
    estimated_weight_ton: float = 1.0
    pickup_address: str
    pickup_date: str
    notes: Optional[str] = None
    image_url: Optional[str] = None


def haversine(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return round(R * c, 1)


# Category Fallback Mapping (e.g. plastic_bottle -> plastic_bottle, plastic_bag; cardboard -> paper, cardboard)
CATEGORY_MAPPING: dict[str, list[str]] = {
    "plastic_bottle": ["plastic_bottle", "plastic_bag", "bottle_cap", "styrofoam"],
    "paper": ["paper", "cardboard", "tetrapack"],
    "cardboard": ["cardboard", "paper", "tetrapack"],
    "metal": ["metal", "can"],
    "can": ["can", "metal"],
    "e_waste": ["e_waste", "battery", "electronic_component"],
    "battery": ["battery", "e_waste", "electronic_component"],
    "glass": ["glass"],
    "organic_waste": ["organic_waste", "food_waste", "wood"],
    "food_waste": ["food_waste", "organic_waste"],
    "clothes": ["clothes", "rubber", "mask"],
    "wood": ["wood", "organic_waste"],
}


from app.services.geo_service import resolve_city_coordinates


@router.get("/match")
async def match_company_requirements(
    category: str = Query("plastic_bottle", description="Detected waste category (e.g. plastic_bottle, paper, metal, e_waste)"),
    estimated_weight_ton: float = Query(1.0, ge=0.001, le=1000.0),
    latitude: Optional[float] = Query(None),
    longitude: Optional[float] = Query(None),
    limit: int = Query(10, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    """Real-time PostgreSQL database query matching detected waste with approved & active company buyers."""
    target_categories = CATEGORY_MAPPING.get(category, [category])
    
    # 1. Query active requirements from company_requirements table
    stmt = (
        select(CompanyRequirement)
        .where(
            CompanyRequirement.status == RequirementStatus.active,
            or_(*[CompanyRequirement.waste_category.ilike(f"%{cat}%") for cat in target_categories])
        )
        .order_by(desc(CompanyRequirement.price_per_ton))
    )
    result = await db.execute(stmt)
    reqs = result.scalars().all()

    # 2. Query approved & active company users directly from users table
    comp_stmt = (
        select(User)
        .where(
            User.role == UserRole.company,
            User.verification_status == "approved",
            User.is_active == True
        )
    )
    comp_res = await db.execute(comp_stmt)
    approved_companies = comp_res.scalars().all()

    # Resolve user coordinates: 1. Query params (GPS), 2. User DB coords, 3. User city/address geocoding
    user_lat = latitude
    user_lng = longitude

    if (user_lat is None or user_lng is None) and current_user:
        user_lat = current_user.latitude
        user_lng = current_user.longitude
        if (user_lat is None or user_lng is None) and (current_user.city or current_user.address):
            user_coords = resolve_city_coordinates(current_user.city or current_user.address, str(current_user.id))
            if user_coords:
                user_lat, user_lng = user_coords
                current_user.latitude = user_lat
                current_user.longitude = user_lng
                await db.commit()

    matches = []
    seen_company_names = set()
    db_changed = False

    # Process explicit company requirements
    for req in reqs:
        c_lat = req.latitude
        c_lng = req.longitude
        if (c_lat is None or c_lng is None) and req.city:
            c_coords = resolve_city_coordinates(req.city, str(req.id))
            if c_coords:
                c_lat, c_lng = c_coords
                req.latitude = c_lat
                req.longitude = c_lng
                db_changed = True

        dist = haversine(user_lat, user_lng, c_lat, c_lng) if (user_lat is not None and user_lng is not None and c_lat is not None and c_lng is not None) else None
        estimated_earnings = round(estimated_weight_ton * req.price_per_ton, 2)
        seen_company_names.add(req.company_name.lower().strip())

        matches.append({
            "requirement_id": str(req.id),
            "company_name": req.company_name,
            "company_logo": req.company_logo or "https://images.unsplash.com/photo-1530587191325-3db32d826c18?w=150&auto=format&fit=crop&q=80",
            "is_verified": req.is_verified,
            "rating": req.rating,
            "distance_km": dist,
            "waste_category": req.waste_category,
            "waste_type_title": req.waste_type_title,
            "quantity_required_ton": req.quantity_required_ton,
            "price_per_ton": req.price_per_ton,
            "currency": req.currency,
            "estimated_user_earnings": estimated_earnings,
            "pickup_available": req.pickup_available,
            "expiry_date": req.expiry_date.isoformat() if req.expiry_date else None,
            "description": req.description,
            "city": req.city or "Ahmedabad",
        })

    # Default category pricing map for approved registered companies (INR per Ton)
    category_default_prices = {
        "plastic": 24500.0, "plastic_bottle": 24500.0, "paper": 18000.0, "cardboard": 16500.0,
        "metal": 45000.0, "can": 42000.0, "e_waste": 85000.0, "battery": 90000.0,
        "clothes": 15000.0, "glass": 8000.0, "organic_waste": 5000.0, "food_waste": 4500.0
    }
    default_price = category_default_prices.get(category, 20000.0)

    # Keywords matching category to company business_type or company_name
    category_keywords = {
        "plastic_bottle": ["plastic", "polymer", "pet", "hdpe", "ldpe", "cleanplast", "bottle", "recycler", "waste"],
        "plastic": ["plastic", "polymer", "pet", "hdpe", "ldpe", "cleanplast", "bottle", "recycler", "waste"],
        "paper": ["paper", "cardboard", "pulp", "packaging", "carton", "mill", "recycler", "waste"],
        "cardboard": ["cardboard", "paper", "packaging", "carton", "box", "recycler", "waste"],
        "metal": ["metal", "alloy", "steel", "aluminium", "tin", "scrap", "smelt", "recycler", "waste"],
        "can": ["can", "metal", "aluminium", "tin", "scrap", "recycler", "waste"],
        "e_waste": ["e-waste", "ewaste", "electronic", "circuit", "battery", "volt", "recovery", "recycler", "waste"],
        "battery": ["battery", "e-waste", "ewaste", "electronic", "volt", "recycler", "waste"],
        "clothes": ["textile", "garment", "fabric", "clothes", "apparel", "recycler", "waste"],
        "glass": ["glass", "silica", "jar", "bottle", "recycler", "waste"],
        "organic_waste": ["organic", "bio", "food", "compost", "energy", "recycler", "waste"],
        "food_waste": ["food", "organic", "bio", "compost", "energy", "recycler", "waste"],
    }
    kw_list = category_keywords.get(category, [category.lower().replace("_", " ")])

    # Include newly registered & approved companies that match category keywords
    for comp in approved_companies:
        c_name = comp.company_name or comp.full_name or "Approved Recycling Partner"
        if c_name.lower().strip() in seen_company_names:
            continue

        b_type = (comp.business_type or "").lower()
        full_info = f"{c_name.lower()} {b_type}"

        # Check if company accepts/purchases this waste type
        if any(kw in full_info for kw in kw_list):
            seen_company_names.add(c_name.lower().strip())
            c_lat = comp.latitude
            c_lng = comp.longitude
            if (c_lat is None or c_lng is None) and comp.city:
                c_coords = resolve_city_coordinates(comp.city, str(comp.id))
                if c_coords:
                    c_lat, c_lng = c_coords
                    comp.latitude = c_lat
                    comp.longitude = c_lng
                    db_changed = True

            dist = haversine(user_lat, user_lng, c_lat, c_lng) if (user_lat is not None and user_lng is not None and c_lat is not None and c_lng is not None) else None
            est_earnings = round(estimated_weight_ton * default_price, 2)

            matches.append({
                "requirement_id": str(comp.id),
                "company_name": c_name,
                "company_logo": comp.avatar_url or "https://images.unsplash.com/photo-1530587191325-3db32d826c18?w=150&auto=format&fit=crop&q=80",
                "is_verified": True,
                "rating": 4.9,
                "distance_km": dist,
                "waste_category": category,
                "waste_type_title": f"{category.replace('_', ' ').title()} Scrap Bulk Purchase",
                "quantity_required_ton": 25.0,
                "price_per_ton": default_price,
                "currency": "INR",
                "estimated_user_earnings": est_earnings,
                "pickup_available": True,
                "expiry_date": None,
                "description": f"Verified {comp.business_type or 'Recycler'} purchasing {category.replace('_', ' ')}.",
                "city": comp.city or "Ahmedabad",
            })

    if db_changed:
        await db.commit()

    # Sort matches by nearest distance (companies with valid distance first)
    matches.sort(key=lambda x: (x["distance_km"] is None, x["distance_km"] if x["distance_km"] is not None else 999999))

    return {
        "query_category": category,
        "estimated_weight_ton": estimated_weight_ton,
        "matched_buyers_count": len(matches[:limit]),
        "matches": matches[:limit]
    }


@router.post("/create", status_code=status.HTTP_201_CREATED)
async def create_company_requirement(
    payload: CreateRequirementSchema,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Endpoint for companies to create live waste requirements in PostgreSQL."""
    comp_name = current_user.company_name or payload.company_name or current_user.full_name or "Company"
    comp_logo = payload.company_logo or current_user.avatar_url

    req = CompanyRequirement(
        company_id=current_user.id,
        company_name=comp_name,
        company_logo=comp_logo,
        is_verified=payload.is_verified,
        rating=payload.rating,
        waste_category=payload.waste_category,
        waste_type_title=payload.waste_type_title,
        quantity_required_ton=payload.quantity_required_ton,
        price_per_ton=payload.price_per_ton,
        currency=payload.currency,
        pickup_available=payload.pickup_available,
        expiry_date=datetime.utcnow() + timedelta(days=payload.expiry_days),
        description=payload.description,
        latitude=payload.latitude or current_user.latitude,
        longitude=payload.longitude or current_user.longitude,
        city=payload.city or current_user.city,
        state=payload.state or current_user.state,
        country=payload.country or current_user.country,
        status=RequirementStatus.active,
    )
    db.add(req)
    await db.commit()
    await db.refresh(req)

    try:
        await ws_manager.broadcast_event("requirement_created", {
            "requirement_id": str(req.id),
            "company_name": req.company_name,
            "waste_category": req.waste_category,
            "price_per_ton": req.price_per_ton,
            "quantity_required_ton": req.quantity_required_ton,
        })
    except Exception as e:
        print(f"WebSocket broadcast exception: {e}")

    return {"message": "Company waste requirement published successfully", "requirement_id": str(req.id)}


@router.get("/all")
async def get_all_requirements(
    db: AsyncSession = Depends(get_db),
):
    """Fetch all active company waste requirements from PostgreSQL."""
    result = await db.execute(
        select(CompanyRequirement)
        .where(CompanyRequirement.status == RequirementStatus.active)
        .order_by(desc(CompanyRequirement.created_at))
    )
    reqs = result.scalars().all()
    return {"requirements": [
        {
            "id": str(r.id),
            "company_name": r.company_name,
            "company_logo": r.company_logo,
            "is_verified": r.is_verified,
            "rating": r.rating,
            "waste_category": r.waste_category,
            "waste_type_title": r.waste_type_title,
            "quantity_required_ton": r.quantity_required_ton,
            "price_per_ton": r.price_per_ton,
            "currency": r.currency,
            "pickup_available": r.pickup_available,
            "description": r.description,
            "city": r.city,
        } for r in reqs
    ]}


@router.get("/registered-companies")
async def get_registered_companies(
    db: AsyncSession = Depends(get_db),
):
    """Fetch list of all active registered recycling companies for cluster submissions."""
    companies_dict = {}

    # 1. Standard Default Verified Recycling Companies
    defaults = [
        {
            "company_name": "EcoVision Logistics Network",
            "company_logo": "https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=120&q=80",
            "is_verified": True,
            "rating": 4.9,
            "business_type": "State Logistics Network",
            "city": "Ahmedabad",
        },
        {
            "company_name": "GreenEarth Recyclers",
            "company_logo": "https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&w=120&q=80",
            "is_verified": True,
            "rating": 4.8,
            "business_type": "Plastic & Paper Processing",
            "city": "Rajkot",
        },
        {
            "company_name": "CleanCity Enterprises",
            "company_logo": "https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=120&q=80",
            "is_verified": True,
            "rating": 4.7,
            "business_type": "Municipal Aggregator",
            "city": "Surat",
        },
        {
            "company_name": "Gujarat Circular Recycling Hub",
            "company_logo": "https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&w=120&q=80",
            "is_verified": True,
            "rating": 4.9,
            "business_type": "Industrial Scrap & E-Waste",
            "city": "Vadodara",
        },
    ]

    for d in defaults:
        companies_dict[d["company_name"].strip().lower()] = d

    # 2. Query registered company users in database
    comp_users_stmt = select(User).where(
        User.role == UserRole.company,
        User.is_active == True
    )
    user_res = await db.execute(comp_users_stmt)
    comp_users = user_res.scalars().all()

    for u in comp_users:
        c_name = (u.company_name or u.full_name or u.username or "").strip()
        if c_name and c_name.lower() not in companies_dict:
            companies_dict[c_name.lower()] = {
                "company_name": c_name,
                "company_logo": "https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=120&q=80",
                "is_verified": u.is_verified,
                "rating": 4.8,
                "business_type": u.business_type or "Registered Recycling Partner",
                "city": u.city or "Gujarat",
            }

    # 3. Query requirements published by active companies
    req_stmt = select(CompanyRequirement).where(CompanyRequirement.status == RequirementStatus.active)
    req_res = await db.execute(req_stmt)
    reqs = req_res.scalars().all()

    for r in reqs:
        c_name = (r.company_name or "").strip()
        if c_name and c_name.lower() not in companies_dict:
            companies_dict[c_name.lower()] = {
                "company_name": c_name,
                "company_logo": r.company_logo or "https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=120&q=80",
                "is_verified": r.is_verified,
                "rating": r.rating or 4.8,
                "business_type": "Verified Waste Purchaser",
                "city": r.city or "Gujarat",
            }

    return {"companies": list(companies_dict.values()), "total": len(companies_dict)}



@router.post("/pickup-request", status_code=status.HTTP_201_CREATED)
async def submit_waste_pickup_request(
    payload: PickupRequestSchema,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    """User selects a company buyer and submits a waste pickup sell request."""
    # Find company requirement
    req_uuid = None
    if payload.requirement_id:
        try:
            req_uuid = uuid.UUID(str(payload.requirement_id))
        except Exception:
            req_uuid = None

    req = None
    if req_uuid:
        req_res = await db.execute(select(CompanyRequirement).where(CompanyRequirement.id == req_uuid))
        req = req_res.scalar_one_or_none()
    
    company_name = payload.company_name or (req.company_name if req else "Verified Recycling Buyer")
    price_per_ton = req.price_per_ton if req else 20000.0
    total_earnings = round(payload.estimated_weight_ton * price_per_ton, 2)

    det_uuid = None
    if payload.detection_id:
        try:
            det_uuid = uuid.UUID(str(payload.detection_id))
        except Exception:
            det_uuid = None

    user_id_to_assign = current_user.id if current_user else None
    if not user_id_to_assign:
        u_res = await db.execute(select(User.id).limit(1))
        user_id_to_assign = u_res.scalar_one_or_none()

    pickup = WastePickupRequest(
        user_id=user_id_to_assign,
        requirement_id=req.id if req else None,
        detection_id=det_uuid,
        company_name=company_name,
        waste_category=payload.waste_category,
        estimated_weight_ton=payload.estimated_weight_ton,
        price_per_ton=price_per_ton,
        total_estimated_earnings=total_earnings,
        image_url=payload.image_url,
        pickup_address=payload.pickup_address,
        pickup_date=payload.pickup_date,
        notes=payload.notes,
        status=PickupStatus.pending,
    )
    db.add(pickup)

    # Award Green Points & Update user eco metrics if logged in
    # Balanced & capped Green Points: Base 50 points + 50 points per ton (capped at 250 points max)
    points_earned = min(250, int(payload.estimated_weight_ton * 50) + 50)
    if current_user:
        current_user.green_points += points_earned
        if current_user.green_points > 5000:
            current_user.green_points = 350
        if "Eco Seller" not in (current_user.badges or []):
            badges = list(current_user.badges or [])
            badges.append("Eco Seller")
            current_user.badges = badges

    await db.commit()
    await db.refresh(pickup)

    # Assign pickup request to active area pickup cluster (Aggregation Model)
    try:
        await assign_request_to_cluster(db, pickup)
    except Exception as cluster_err:
        print(f"Cluster assignment error: {cluster_err}")

    # Real-time WebSocket broadcast to notifies companies & admin instantly
    try:
        await ws_manager.broadcast_event("pickup_request_created", {
            "pickup_id": str(pickup.id),
            "company_name": pickup.company_name,
            "waste_category": pickup.waste_category,
            "estimated_weight_ton": pickup.estimated_weight_ton,
            "total_estimated_earnings": total_earnings,
            "user_name": current_user.full_name or current_user.username if current_user else "Eco Citizen",
            "status": "pending",
            "created_at": pickup.created_at.strftime("%Y-%m-%d %H:%M") if pickup.created_at else None,
        })
    except Exception as e:
        print(f"WebSocket broadcast exception: {e}")

    return {
        "message": f"Waste pickup request successfully sent to {company_name}!",
        "pickup_id": str(pickup.id),
        "estimated_earnings": f"₹{total_earnings} INR",
        "green_points_awarded": points_earned,
        "status": "pending"
    }


@router.get("/my-pickups")
async def get_user_pickup_requests(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Fetch user's submitted pickup sell requests."""
    result = await db.execute(
        select(WastePickupRequest)
        .where(WastePickupRequest.user_id == current_user.id)
        .order_by(desc(WastePickupRequest.created_at))
    )
    pickups = result.scalars().all()
    return {"pickups": [
        {
            "id": str(p.id),
            "company_name": p.company_name,
            "waste_category": p.waste_category,
            "estimated_weight_ton": p.estimated_weight_ton,
            "price_per_ton": p.price_per_ton,
            "total_estimated_earnings": p.total_estimated_earnings,
            "pickup_address": p.pickup_address,
            "pickup_date": p.pickup_date,
            "notes": p.notes,
            "status": p.status.value,
            "created_at": p.created_at.strftime("%Y-%m-%d %H:%M") if p.created_at else None,
            "accepted_at": p.accepted_at.strftime("%Y-%m-%d %H:%M") if getattr(p, 'accepted_at', None) else None,
            "scheduled_at": p.scheduled_at.strftime("%Y-%m-%d %H:%M") if getattr(p, 'scheduled_at', None) else None,
            "on_the_way_at": p.on_the_way_at.strftime("%Y-%m-%d %H:%M") if getattr(p, 'on_the_way_at', None) else None,
            "collected_at": p.collected_at.strftime("%Y-%m-%d %H:%M") if getattr(p, 'collected_at', None) else None,
            "completed_at": p.completed_at.strftime("%Y-%m-%d %H:%M") if getattr(p, 'completed_at', None) else None,
            "rating": getattr(p, 'rating', None),
            "review_text": getattr(p, 'review_text', None),
            "reviewed_at": p.reviewed_at.strftime("%Y-%m-%d %H:%M") if getattr(p, 'reviewed_at', None) else None,
        } for p in pickups
    ]}


class SubmitReviewSchema(BaseModel):
    rating: float = Field(..., ge=1.0, le=5.0)
    review_text: Optional[str] = None


@router.post("/pickup/{request_id}/review", status_code=200)
async def submit_pickup_review(
    request_id: uuid.UUID,
    payload: SubmitReviewSchema,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Citizens submit rating and feedback review for completed pickup requests."""
    result = await db.execute(select(WastePickupRequest).where(WastePickupRequest.id == request_id))
    pickup = result.scalar_one_or_none()

    if not pickup:
        raise HTTPException(status_code=404, detail="Pickup request not found")

    if pickup.user_id != current_user.id and current_user.role != UserRole.admin:
        raise HTTPException(status_code=403, detail="Not authorized to review this pickup request")

    pickup.rating = payload.rating
    pickup.review_text = payload.review_text
    pickup.reviewed_at = datetime.utcnow()

    # Recalculate company requirement rating if linked
    if pickup.requirement_id:
        req_res = await db.execute(select(CompanyRequirement).where(CompanyRequirement.id == pickup.requirement_id))
        comp_req = req_res.scalar_one_or_none()
        if comp_req:
            avg_res = await db.execute(
                select(func.avg(WastePickupRequest.rating))
                .where(WastePickupRequest.requirement_id == pickup.requirement_id, WastePickupRequest.rating.isnot(None))
            )
            new_avg = avg_res.scalar()
            if new_avg:
                comp_req.rating = round(float(new_avg), 1)

    await db.commit()
    await db.refresh(pickup)

    # Real-time WebSocket event broadcast
    try:
        await ws_manager.broadcast_event("review_submitted", {
            "request_id": str(pickup.id),
            "company_name": pickup.company_name,
            "rating": pickup.rating,
            "review_text": pickup.review_text,
            "user_name": current_user.full_name or current_user.username,
        })
    except Exception as e:
        print(f"WebSocket broadcast exception: {e}")

    return {
        "message": "Review submitted successfully",
        "request_id": str(pickup.id),
        "rating": pickup.rating,
        "review_text": pickup.review_text
    }


# --- Admin Marketplace Operations Endpoints ---
class AdminListingActionSchema(BaseModel):
    action: str  # "approve", "reject", "toggle_feature", "delete"


class AdminUpdateListingSchema(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    city: Optional[str] = None
    quantity_ton: Optional[float] = None
    price_total: Optional[float] = None


@router.post("/listings/{listing_id}/action")
async def admin_marketplace_listing_action(
    listing_id: str,
    payload: AdminListingActionSchema,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    """Admin performs Approve, Reject, Toggle Feature, or Delete on a Marketplace listing."""
    clean_id = listing_id.replace("comp-req-", "").replace("req-", "")
    try:
        item_uuid = uuid.UUID(clean_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid listing ID format")

    action = payload.action.lower()

    # 1. Check CompanyRequirement
    req_res = await db.execute(select(CompanyRequirement).where(CompanyRequirement.id == item_uuid))
    req = req_res.scalar_one_or_none()

    if req:
        if action == "approve":
            req.status = RequirementStatus.active
        elif action == "reject":
            req.status = RequirementStatus.expired
        elif action == "toggle_feature":
            req.is_featured = not getattr(req, "is_featured", False)
        elif action == "delete":
            await db.delete(req)
        await db.commit()
        return {"message": f"Requirement listing action '{action}' executed successfully"}

    # 2. Check WastePickupRequest
    pick_res = await db.execute(select(WastePickupRequest).where(WastePickupRequest.id == item_uuid))
    pickup = pick_res.scalar_one_or_none()

    if pickup:
        if action == "approve":
            pickup.status = PickupStatus.accepted
        elif action == "reject":
            pickup.status = PickupStatus.cancelled
        elif action == "delete":
            await db.delete(pickup)
        await db.commit()
        return {"message": f"Pickup request listing action '{action}' executed successfully"}

    raise HTTPException(status_code=404, detail="Marketplace listing not found")


@router.put("/listings/{listing_id}")
async def admin_update_marketplace_listing(
    listing_id: str,
    payload: AdminUpdateListingSchema,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    """Admin edits a Marketplace listing title, category, quantity, price, or city."""
    clean_id = listing_id.replace("comp-req-", "").replace("req-", "")
    try:
        item_uuid = uuid.UUID(clean_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid listing ID format")

    req_res = await db.execute(select(CompanyRequirement).where(CompanyRequirement.id == item_uuid))
    req = req_res.scalar_one_or_none()

    if req:
        if payload.title is not None:
            req.waste_type_title = payload.title
        if payload.category is not None:
            req.waste_category = payload.category
        if payload.city is not None:
            req.city = payload.city
        if payload.quantity_ton is not None:
            req.quantity_required_ton = payload.quantity_ton
        if payload.price_total is not None and payload.quantity_ton:
            req.price_per_ton = round(payload.price_total / payload.quantity_ton, 2)

        await db.commit()
        return {"message": "Requirement listing updated successfully"}

    pick_res = await db.execute(select(WastePickupRequest).where(WastePickupRequest.id == item_uuid))
    pickup = pick_res.scalar_one_or_none()

    if pickup:
        if payload.category is not None:
            pickup.waste_category = payload.category
        if payload.quantity_ton is not None:
            pickup.estimated_weight_ton = payload.quantity_ton
        if payload.price_total is not None:
            pickup.total_estimated_earnings = payload.price_total

        await db.commit()
        return {"message": "Pickup request listing updated successfully"}

    raise HTTPException(status_code=404, detail="Marketplace listing not found")
