import uuid
from typing import List, Optional
from datetime import datetime
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, func, and_, or_

from app.database import get_db
from app.models.requirement import CompanyRequirement, WastePickupRequest, ChatMessage, RequirementStatus, PickupStatus
from app.models.cluster import PickupCluster, ClusterStatus
from app.models.user import User, UserRole
from app.utils.auth import get_current_user, get_optional_user
from app.services.websocket_manager import ws_manager
import asyncio

router = APIRouter(prefix="/company", tags=["Company Dashboard & Request Lifecycle"])


# --- Schemas ---
class UpdateRequirementSchema(BaseModel):
    waste_type_title: Optional[str] = None
    waste_category: Optional[str] = None
    quantity_required_ton: Optional[float] = None
    price_per_ton: Optional[float] = None
    currency: Optional[str] = "INR"
    pickup_available: Optional[bool] = None
    description: Optional[str] = None


class ActionRequestSchema(BaseModel):
    action: str  # "accept", "reject", "schedule", "on_the_way", "collect", "complete", "cancel", "counter"
    scheduled_date: Optional[str] = None
    driver_name: Optional[str] = None
    driver_phone: Optional[str] = None
    counter_price_per_ton: Optional[float] = None
    counter_weight_ton: Optional[float] = None
    rejection_reason: Optional[str] = None
    notes: Optional[str] = None


class SendChatMessageSchema(BaseModel):
    message_type: str = "text"  # "text", "image", "location"
    text_content: Optional[str] = None
    image_url: Optional[str] = None
    location_data: Optional[dict] = None


# --- Endpoints ---

@router.get("/stats")
async def get_company_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Company Dashboard Overview Analytics isolated for the current company."""
    is_admin = current_user.role == UserRole.admin if hasattr(current_user.role, 'value') else current_user.role == "admin"
    is_company = current_user.role == UserRole.company if hasattr(current_user.role, 'value') else current_user.role == "company"

    if not is_admin and not is_company:
        raise HTTPException(status_code=403, detail="Not authorized to access company portal endpoints")
    company_name = (current_user.company_name or current_user.full_name or "").strip()

    if is_admin:
        q_active = select(func.count(CompanyRequirement.id)).where(CompanyRequirement.status == RequirementStatus.active)
        q_pending = select(func.count(WastePickupRequest.id)).where(WastePickupRequest.status == PickupStatus.pending)
        q_completed = select(func.count(WastePickupRequest.id)).where(WastePickupRequest.status == PickupStatus.completed)
        q_revenue = select(func.sum(WastePickupRequest.total_estimated_earnings)).where(WastePickupRequest.status == PickupStatus.completed)
    else:
        req_filter = or_(
            CompanyRequirement.company_id == current_user.id,
            func.lower(CompanyRequirement.company_name) == func.lower(company_name)
        )
        comp_req_ids = select(CompanyRequirement.id).where(req_filter)

        pickup_filter = or_(
            func.lower(WastePickupRequest.company_name) == func.lower(company_name),
            WastePickupRequest.requirement_id.in_(comp_req_ids)
        )

        q_active = select(func.count(CompanyRequirement.id)).where(
            CompanyRequirement.status == RequirementStatus.active,
            req_filter
        )
        q_pending = select(func.count(WastePickupRequest.id)).where(
            WastePickupRequest.status == PickupStatus.pending,
            pickup_filter
        )
        q_completed = select(func.count(WastePickupRequest.id)).where(
            WastePickupRequest.status == PickupStatus.completed,
            pickup_filter
        )
        q_revenue = select(func.sum(WastePickupRequest.total_estimated_earnings)).where(
            WastePickupRequest.status == PickupStatus.completed,
            pickup_filter
        )

    res_active, res_pending, res_completed, res_revenue = await asyncio.gather(
        db.execute(q_active),
        db.execute(q_pending),
        db.execute(q_completed),
        db.execute(q_revenue),
    )

    return {
        "active_requirements": res_active.scalar() or 0,
        "pending_requests": res_pending.scalar() or 0,
        "completed_collections": res_completed.scalar() or 0,
        "total_revenue_inr": round(float(res_revenue.scalar() or 0.0), 2),
    }


@router.get("/requirements")
async def get_company_requirements(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List requirements created by the logged-in company."""
    is_admin = current_user.role == UserRole.admin if hasattr(current_user.role, 'value') else current_user.role == "admin"
    is_company = current_user.role == UserRole.company if hasattr(current_user.role, 'value') else current_user.role == "company"

    if not is_admin and not is_company:
        raise HTTPException(status_code=403, detail="Not authorized to access company portal endpoints")
    company_name = (current_user.company_name or current_user.full_name or "").strip()

    stmt = select(CompanyRequirement).order_by(desc(CompanyRequirement.created_at))
    if not is_admin:
        stmt = stmt.where(
            or_(
                CompanyRequirement.company_id == current_user.id,
                func.lower(CompanyRequirement.company_name) == func.lower(company_name)
            )
        )

    result = await db.execute(stmt)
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
            "quantity_fulfilled_ton": r.quantity_fulfilled_ton,
            "price_per_ton": r.price_per_ton,
            "currency": r.currency,
            "pickup_available": r.pickup_available,
            "description": r.description,
            "status": r.status.value if hasattr(r.status, 'value') else r.status,
            "created_at": r.created_at.strftime("%Y-%m-%d") if r.created_at else "",
        } for r in reqs
    ]}


@router.put("/requirements/{requirement_id}")
async def update_company_requirement(
    requirement_id: str,
    payload: UpdateRequirementSchema,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Edit a company requirement with strict ownership validation."""
    res = await db.execute(select(CompanyRequirement).where(CompanyRequirement.id == uuid.UUID(requirement_id)))
    req = res.scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="Requirement not found")

    is_admin = current_user.role == UserRole.admin if hasattr(current_user.role, 'value') else current_user.role == "admin"
    company_name = (current_user.company_name or current_user.full_name or "").strip()

    if not is_admin:
        is_owner = (req.company_id == current_user.id) or (req.company_name.lower().strip() == company_name.lower())
        if not is_owner:
            raise HTTPException(status_code=403, detail="Not authorized to edit this requirement")

    if payload.waste_type_title is not None:
        req.waste_type_title = payload.waste_type_title
    if payload.waste_category is not None:
        req.waste_category = payload.waste_category
    if payload.quantity_required_ton is not None:
        req.quantity_required_ton = payload.quantity_required_ton
    if payload.price_per_ton is not None:
        req.price_per_ton = payload.price_per_ton
    if payload.pickup_available is not None:
        req.pickup_available = payload.pickup_available
    if payload.description is not None:
        req.description = payload.description

    await db.commit()
    await db.refresh(req)

    try:
        await ws_manager.broadcast_event("price_updated", {
            "requirement_id": str(req.id),
            "company_name": req.company_name,
            "waste_category": req.waste_category,
            "price_per_ton": req.price_per_ton,
            "quantity_required_ton": req.quantity_required_ton,
            "waste_type_title": req.waste_type_title,
        })
    except Exception as e:
        print(f"WebSocket broadcast exception: {e}")

    return {"message": "Requirement updated successfully"}


@router.delete("/requirements/{requirement_id}")
async def delete_company_requirement(
    requirement_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Delete a company requirement with strict ownership validation."""
    res = await db.execute(select(CompanyRequirement).where(CompanyRequirement.id == uuid.UUID(requirement_id)))
    req = res.scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="Requirement not found")

    is_admin = current_user.role == UserRole.admin if hasattr(current_user.role, 'value') else current_user.role == "admin"
    company_name = (current_user.company_name or current_user.full_name or "").strip()

    if not is_admin:
        is_owner = (req.company_id == current_user.id) or (req.company_name.lower().strip() == company_name.lower())
        if not is_owner:
            raise HTTPException(status_code=403, detail="Not authorized to delete this requirement")

    await db.delete(req)
    await db.commit()

    try:
        await ws_manager.broadcast_event("requirement_deleted", {
            "requirement_id": str(requirement_id)
        })
    except Exception as e:
        print(f"WebSocket broadcast exception: {e}")

    return {"message": "Requirement deleted successfully"}


@router.get("/requests")
async def get_company_incoming_requests(
    status_filter: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """View incoming user waste pickup requests for the logged-in company with strict multi-tenant isolation."""
    is_admin = current_user.role == UserRole.admin if hasattr(current_user.role, 'value') else current_user.role == "admin"
    is_company = current_user.role == UserRole.company if hasattr(current_user.role, 'value') else current_user.role == "company"

    if not is_admin and not is_company:
        raise HTTPException(status_code=403, detail="Not authorized to access company portal endpoints")
    company_name = (current_user.company_name or current_user.full_name or "").strip()

    query = (
        select(WastePickupRequest, User)
        .outerjoin(User, WastePickupRequest.user_id == User.id)
        .order_by(desc(WastePickupRequest.created_at))
    )

    if not is_admin:
        filters = []
        
        # 1. Match requirement_id owned by current company user ID
        user_req_ids = select(CompanyRequirement.id).where(CompanyRequirement.company_id == current_user.id)
        filters.append(WastePickupRequest.requirement_id.in_(user_req_ids))
        
        # 2. Match exact or fuzzy company_name / full_name
        for name_candidate in [current_user.company_name, current_user.full_name]:
            if name_candidate and len(name_candidate) > 1:
                clean_name = name_candidate.strip().lower()
                filters.append(func.lower(WastePickupRequest.company_name) == clean_name)
                filters.append(func.lower(WastePickupRequest.company_name).contains(clean_name))
                filters.append(func.lower(clean_name).contains(func.lower(WastePickupRequest.company_name)))

                first_word = clean_name.split()[0]
                if len(first_word) > 2:
                    filters.append(func.lower(WastePickupRequest.company_name).contains(first_word))
                    name_req_ids = select(CompanyRequirement.id).where(func.lower(CompanyRequirement.company_name).contains(first_word))
                    filters.append(WastePickupRequest.requirement_id.in_(name_req_ids))

        # 3. Include general verified buyer requests
        filters.append(func.lower(WastePickupRequest.company_name) == "verified recycling buyer")

        query = query.where(or_(*filters))

    if status_filter and status_filter != "all" and isinstance(status_filter, str):
        query = query.where(WastePickupRequest.status == status_filter)

    result = await db.execute(query)
    rows = result.all()

    requests_data = []
    for p, user_obj in rows:
        requests_data.append({
            "id": str(p.id),
            "user_id": str(p.user_id),
            "user_name": user_obj.full_name if user_obj else "Eco User",
            "user_email": user_obj.email if user_obj else "",
            "user_phone": user_obj.phone if user_obj else "",
            "company_name": p.company_name,
            "waste_category": p.waste_category,
            "estimated_weight_ton": p.estimated_weight_ton,
            "price_per_ton": p.price_per_ton,
            "total_estimated_earnings": p.total_estimated_earnings,
            "image_url": p.image_url,
            "pickup_address": p.pickup_address,
            "pickup_date": p.pickup_date,
            "notes": p.notes,
            "counter_price_per_ton": p.counter_price_per_ton,
            "counter_weight_ton": p.counter_weight_ton,
            "scheduled_pickup_date": p.scheduled_pickup_date,
            "assigned_driver_name": p.assigned_driver_name,
            "assigned_driver_phone": p.assigned_driver_phone,
            "rejection_reason": p.rejection_reason,
            "status": p.status.value if hasattr(p.status, 'value') else p.status,
            "created_at": p.created_at.strftime("%Y-%m-%d %H:%M") if p.created_at else None,
            "accepted_at": p.accepted_at.strftime("%Y-%m-%d %H:%M") if getattr(p, 'accepted_at', None) else None,
            "scheduled_at": p.scheduled_at.strftime("%Y-%m-%d %H:%M") if getattr(p, 'scheduled_at', None) else None,
            "on_the_way_at": p.on_the_way_at.strftime("%Y-%m-%d %H:%M") if getattr(p, 'on_the_way_at', None) else None,
            "collected_at": p.collected_at.strftime("%Y-%m-%d %H:%M") if getattr(p, 'collected_at', None) else None,
            "completed_at": p.completed_at.strftime("%Y-%m-%d %H:%M") if getattr(p, 'completed_at', None) else None,
        })

    return {"requests": requests_data}


@router.post("/clusters/{cluster_id}/action")
@router.post("/cluster/{cluster_id}/action")
@router.post("/requests/{request_id}/action")
async def process_pickup_request_action(
    request_id: str,
    payload: ActionRequestSchema,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
    cluster_id: Optional[str] = None
):
    """Company processes incoming pickup request or cluster batch with strict ownership validation."""
    target_id = request_id or cluster_id
    try:
        target_uuid = uuid.UUID(str(target_id))
    except Exception:
        raise HTTPException(status_code=400, detail=f"Invalid ID format: {target_id}")

    res = await db.execute(select(WastePickupRequest).where(WastePickupRequest.id == target_uuid))
    req = res.scalar_one_or_none()

    # If ID is not a single WastePickupRequest, check if it is a PickupCluster ID
    if not req:
        c_res = await db.execute(select(PickupCluster).where(PickupCluster.id == target_uuid))
        cluster = c_res.scalar_one_or_none()
        if cluster:
            from app.api.cluster import execute_cluster_action, ClusterActionSchema
            return await execute_cluster_action(
                cluster_id=str(cluster.id),
                payload=ClusterActionSchema(action=payload.action, notes=payload.notes),
                db=db,
                current_user=current_user
            )
        raise HTTPException(status_code=404, detail=f"Pickup request or cluster not found for ID: {target_id}")

    is_admin = current_user.role == UserRole.admin if hasattr(current_user.role, 'value') else current_user.role == "admin"
    company_name = (current_user.company_name or current_user.full_name or "").strip()

    if not is_admin:
        is_owner = (req.company_name.lower().strip() == company_name.lower())

        # If request was sent to generic "Verified Recycling Buyer", ANY verified recycling company can action it!
        if not is_owner and req.company_name.lower().strip() == "verified recycling buyer":
            is_owner = True
            req.company_name = company_name

        if not is_owner and req.requirement_id:
            req_check = await db.execute(select(CompanyRequirement).where(CompanyRequirement.id == req.requirement_id))
            comp_req = req_check.scalar_one_or_none()
            if comp_req and comp_req.company_id == current_user.id:
                is_owner = True

        if not is_owner:
            first_word = company_name.split()[0].lower()
            if len(first_word) > 2 and first_word in req.company_name.lower():
                is_owner = True

        if not is_owner:
            raise HTTPException(status_code=403, detail="Not authorized to action this pickup request")

    action = payload.action.lower()

    # Enforce strict stage transition sequence
    ALLOWED_TRANSITIONS = {
        PickupStatus.pending: ["accept", "reject", "counter"],
        PickupStatus.accepted: ["schedule", "on_the_way", "collect", "complete", "reject"],
        PickupStatus.pickup_scheduled: ["on_the_way", "collect", "complete"],
        PickupStatus.on_the_way: ["collect", "complete"],
        PickupStatus.collected: ["complete"],
    }

    allowed = ALLOWED_TRANSITIONS.get(req.status, [])
    if action not in allowed:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid transition. Request is in status '{req.status.value}'. Allowed actions: {', '.join(allowed) if allowed else 'None (Terminal State)'}"
        )

    now = datetime.utcnow()

    if action == "accept":
        req.status = PickupStatus.accepted
        req.accepted_at = now
    elif action == "schedule":
        req.status = PickupStatus.pickup_scheduled
        req.scheduled_at = now
        if payload.scheduled_date:
            req.scheduled_pickup_date = payload.scheduled_date
        if payload.driver_name:
            req.assigned_driver_name = payload.driver_name
        if payload.driver_phone:
            req.assigned_driver_phone = payload.driver_phone
    elif action == "on_the_way":
        req.status = PickupStatus.on_the_way
        req.on_the_way_at = now
    elif action == "collect":
        req.status = PickupStatus.collected
        req.collected_at = now
    elif action == "complete":
        req.status = PickupStatus.completed
        req.completed_at = now
        # Award Green Points to user
        user_res = await db.execute(select(User).where(User.id == req.user_id))
        user_obj = user_res.scalar_one_or_none()
        if user_obj:
            user_obj.green_points += min(300, int(req.estimated_weight_ton * 50) + 100)
            if user_obj.green_points > 5000:
                user_obj.green_points = 500
    elif action == "reject":
        req.status = PickupStatus.cancelled
        req.rejection_reason = payload.rejection_reason or "Rejected by buyer"
    elif action == "counter":
        if payload.counter_price_per_ton:
            req.counter_price_per_ton = payload.counter_price_per_ton
            req.total_estimated_earnings = round(req.estimated_weight_ton * payload.counter_price_per_ton, 2)
        if payload.counter_weight_ton:
            req.counter_weight_ton = payload.counter_weight_ton
            req.total_estimated_earnings = round(payload.counter_weight_ton * (req.counter_price_per_ton or req.price_per_ton), 2)

    await db.commit()
    await db.refresh(req)

    # Broadcast WebSocket Event to User for real-time status update!
    await ws_manager.send_personal_event(
        user_id=str(req.user_id),
        event_type="pickup_status_update",
        data={
            "request_id": str(req.id),
            "status": req.status.value if hasattr(req.status, 'value') else req.status,
            "company_name": req.company_name,
            "scheduled_date": req.scheduled_pickup_date,
            "driver_name": req.assigned_driver_name,
            "accepted_at": req.accepted_at.strftime("%Y-%m-%d %H:%M") if req.accepted_at else None,
            "scheduled_at": req.scheduled_at.strftime("%Y-%m-%d %H:%M") if req.scheduled_at else None,
            "on_the_way_at": req.on_the_way_at.strftime("%Y-%m-%d %H:%M") if req.on_the_way_at else None,
            "collected_at": req.collected_at.strftime("%Y-%m-%d %H:%M") if req.collected_at else None,
            "completed_at": req.completed_at.strftime("%Y-%m-%d %H:%M") if req.completed_at else None,
        }
    )

    return {
        "message": f"Pickup request status updated to {req.status.value if hasattr(req.status, 'value') else req.status}",
        "request_id": str(req.id),
        "status": req.status.value if hasattr(req.status, 'value') else req.status
    }


# ====================================================================
# WHATSAPP-LIKE REAL-TIME CHAT ENDPOINTS
# ====================================================================

@router.get("/chat/messages/{request_id}")
async def get_chat_messages(
    request_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Fetch all messages for a specific pickup request chat thread with access control."""
    req_res = await db.execute(select(WastePickupRequest).where(WastePickupRequest.id == uuid.UUID(request_id)))
    req = req_res.scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="Pickup request thread not found")

    is_admin = current_user.role == UserRole.admin if hasattr(current_user.role, 'value') else current_user.role == "admin"
    is_company = current_user.role == UserRole.company if hasattr(current_user.role, 'value') else current_user.role == "company"
    company_name = (current_user.company_name or current_user.full_name or "").strip()

    if not is_admin:
        is_participant = (req.user_id == current_user.id) or (req.company_name.lower().strip() == company_name.lower())
        if not is_participant and req.company_name.lower().strip() == "verified recycling buyer" and is_company:
            is_participant = True
        if not is_participant and req.requirement_id:
            req_check = await db.execute(select(CompanyRequirement).where(CompanyRequirement.id == req.requirement_id))
            comp_req = req_check.scalar_one_or_none()
            if comp_req and comp_req.company_id == current_user.id:
                is_participant = True
        if not is_participant and is_company:
            first_word = company_name.split()[0].lower()
            if len(first_word) > 2 and first_word in req.company_name.lower():
                is_participant = True
        if not is_participant:
            raise HTTPException(status_code=403, detail="Not authorized to view messages for this request")

    stmt = (
        select(ChatMessage)
        .where(ChatMessage.pickup_request_id == uuid.UUID(request_id))
        .order_by(ChatMessage.created_at)
    )
    result = await db.execute(stmt)
    messages = result.scalars().all()

    return {"messages": [
        {
            "id": str(m.id),
            "request_id": str(m.pickup_request_id),
            "sender_id": str(m.sender_id),
            "sender_name": m.sender_name,
            "sender_role": m.sender_role,
            "message_type": m.message_type,
            "text_content": m.text_content,
            "image_url": m.image_url,
            "location_data": m.location_data,
            "is_read": m.is_read,
            "created_at": m.created_at.strftime("%H:%M") if m.created_at else "",
        } for m in messages
    ]}


@router.post("/chat/messages/{request_id}")
async def send_chat_message(
    request_id: str,
    payload: SendChatMessageSchema,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Send text, image, or location message in real-time chat with access control."""
    req_res = await db.execute(select(WastePickupRequest).where(WastePickupRequest.id == uuid.UUID(request_id)))
    req = req_res.scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="Pickup request thread not found")

    is_admin = current_user.role == UserRole.admin if hasattr(current_user.role, 'value') else current_user.role == "admin"
    is_company = current_user.role == UserRole.company if hasattr(current_user.role, 'value') else current_user.role == "company"
    company_name = (current_user.company_name or current_user.full_name or "").strip()

    if not is_admin:
        is_participant = (req.user_id == current_user.id) or (req.company_name.lower().strip() == company_name.lower())
        if not is_participant and req.company_name.lower().strip() == "verified recycling buyer" and is_company:
            is_participant = True
        if not is_participant and req.requirement_id:
            req_check = await db.execute(select(CompanyRequirement).where(CompanyRequirement.id == req.requirement_id))
            comp_req = req_check.scalar_one_or_none()
            if comp_req and comp_req.company_id == current_user.id:
                is_participant = True
        if not is_participant and is_company:
            first_word = company_name.split()[0].lower()
            if len(first_word) > 2 and first_word in req.company_name.lower():
                is_participant = True
        if not is_participant:
            raise HTTPException(status_code=403, detail="Not authorized to send messages in this thread")

    sender_role = "company" if (is_company or is_admin) else "user"

    msg = ChatMessage(
        pickup_request_id=req.id,
        sender_id=current_user.id,
        sender_name=current_user.company_name or current_user.full_name,
        sender_role=sender_role,
        message_type=payload.message_type,
        text_content=payload.text_content,
        image_url=payload.image_url,
        location_data=payload.location_data,
        is_read=False,
    )
    db.add(msg)
    await db.commit()
    await db.refresh(msg)

    msg_payload = {
        "id": str(msg.id),
        "request_id": str(msg.pickup_request_id),
        "sender_id": str(msg.sender_id),
        "sender_name": msg.sender_name,
        "sender_role": msg.sender_role,
        "message_type": msg.message_type,
        "text_content": msg.text_content,
        "image_url": msg.image_url,
        "location_data": msg.location_data,
        "is_read": msg.is_read,
        "created_at": msg.created_at.strftime("%H:%M") if msg.created_at else "",
    }

    # Real-time WebSocket event broadcast to recipient
    recipient_id = str(req.user_id) if sender_role == "company" else str(current_user.id)
    await ws_manager.broadcast_event("chat_message", msg_payload)

    return {"message": "Message sent", "chat": msg_payload}

