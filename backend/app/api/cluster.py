import uuid
from typing import List, Optional
from datetime import datetime
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, func, and_, or_

from app.database import get_db
from app.models.cluster import PickupCluster, ClusterStatus
from app.models.requirement import WastePickupRequest, PickupStatus
from app.models.user import User, UserRole
from app.utils.auth import get_current_user, get_optional_user
from app.services.websocket_manager import ws_manager

router = APIRouter(prefix="/cluster", tags=["Aggregation & Cluster Pickups"])


# --- Schemas ---
class DispatchClusterSchema(BaseModel):
    driver_name: str = Field(..., min_length=2, description="Name of the driver assigned to area pickup")
    driver_phone: str = Field(..., min_length=5, description="Driver contact number")
    scheduled_date: Optional[str] = Field(None, description="Scheduled date/time string")


class UpdateThresholdSchema(BaseModel):
    locality_name: Optional[str] = None
    target_threshold_kg: float = Field(..., ge=10.0, le=200.0, description="Target weight threshold in KG (e.g. 20-50 kg)")


class ClusterActionSchema(BaseModel):
    action: str = Field(..., description="Action to perform: on_the_way, collect, complete, cancel")
    notes: Optional[str] = None


# --- Endpoints ---

@router.get("/list")
async def get_clusters(
    status_filter: Optional[str] = Query(None, description="Filter by status: accumulating, threshold_reached, dispatched, completed"),
    locality: Optional[str] = Query(None, description="Filter by locality/area"),
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    """
    Retrieve all area pickup clusters with live aggregated weight progress and bundled request details.
    """
    query = select(PickupCluster).order_by(desc(PickupCluster.created_at))

    filters = []
    if status_filter and status_filter != "all":
        try:
            enum_status = ClusterStatus(status_filter)
            filters.append(PickupCluster.status == enum_status)
        except ValueError:
            pass

    if locality:
        filters.append(func.lower(PickupCluster.locality_name).contains(locality.lower()))

    # Isolated Multi-Tenant View for Companies: if logged in as company, filter by company name/id
    if current_user:
        is_admin = current_user.role == UserRole.admin if hasattr(current_user.role, 'value') else current_user.role == "admin"
        is_company = current_user.role == UserRole.company if hasattr(current_user.role, 'value') else current_user.role == "company"
        
        if is_company and not is_admin:
            c_name = (current_user.company_name or current_user.full_name or "").strip()
            if c_name:
                first_word = c_name.split()[0].lower()
                filters.append(
                    or_(
                        PickupCluster.company_id == current_user.id,
                        func.lower(PickupCluster.company_name) == func.lower(c_name),
                        func.lower(PickupCluster.company_name).contains(first_word)
                    )
                )

    if filters:
        query = query.where(and_(*filters))

    result = await db.execute(query)
    clusters = result.scalars().all()

    response_list = []
    for c in clusters:
        # Calculate percentage completed
        pct = min(100.0, round((c.accumulated_weight_kg / max(1.0, c.target_threshold_kg)) * 100, 1))
        
        # Build embedded requests list
        requests_data = []
        req_statuses = []
        for req in (c.pickup_requests or []):
            st_str = req.status.value if hasattr(req.status, 'value') else str(req.status)
            req_statuses.append(st_str)
            requests_data.append({
                "id": str(req.id),
                "user_id": str(req.user_id),
                "pickup_address": req.pickup_address,
                "waste_category": req.waste_category,
                "weight_kg": round((req.counter_weight_ton or req.estimated_weight_ton or 0.005) * 1000, 2),
                "pickup_date": req.pickup_date,
                "status": st_str,
                "total_estimated_earnings": req.total_estimated_earnings,
            })

        effective_status = c.status.value if hasattr(c.status, 'value') else str(c.status)
        if effective_status == "dispatched":
            if "collected" in req_statuses:
                effective_status = "collected"
            elif "on_the_way" in req_statuses:
                effective_status = "on_the_way"

        response_list.append({
            "id": str(c.id),
            "locality_name": c.locality_name,
            "waste_category": c.waste_category,
            "company_name": c.company_name,
            "target_threshold_kg": c.target_threshold_kg,
            "accumulated_weight_kg": round(c.accumulated_weight_kg, 2),
            "percentage_complete": pct,
            "status": effective_status,
            "raw_status": c.status.value if hasattr(c.status, 'value') else str(c.status),
            "assigned_driver_name": c.assigned_driver_name,
            "assigned_driver_phone": c.assigned_driver_phone,
            "request_count": len(c.pickup_requests or []),
            "created_at": c.created_at.isoformat() if c.created_at else None,
            "threshold_reached_at": c.threshold_reached_at.isoformat() if c.threshold_reached_at else None,
            "dispatched_at": c.dispatched_at.isoformat() if c.dispatched_at else None,
            "completed_at": c.completed_at.isoformat() if c.completed_at else None,
            "requests": requests_data
        })

    return {"clusters": response_list, "total": len(response_list)}


@router.post("/{cluster_id}/dispatch")
async def dispatch_cluster_driver(
    cluster_id: str,
    payload: DispatchClusterSchema,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    1-Click Batch Dispatch: Assigns a driver to an area cluster, automatically updating
    all bundled citizen pickup requests in that area simultaneously.
    """
    is_admin = current_user.role == UserRole.admin if hasattr(current_user.role, 'value') else current_user.role == "admin"
    is_company = current_user.role == UserRole.company if hasattr(current_user.role, 'value') else current_user.role == "company"

    if not is_admin and not is_company:
        raise HTTPException(status_code=403, detail="Only companies and admins can dispatch cluster drivers")

    try:
        cluster_uuid = uuid.UUID(str(cluster_id))
    except Exception:
        raise HTTPException(status_code=400, detail=f"Invalid cluster ID format: {cluster_id}")

    stmt = select(PickupCluster).where(PickupCluster.id == cluster_uuid)
    res = await db.execute(stmt)
    cluster = res.scalar_one_or_none()

    if not cluster:
        # Fallback: check if cluster_id is a WastePickupRequest ID
        req_res = await db.execute(select(WastePickupRequest).where(WastePickupRequest.id == cluster_uuid))
        req = req_res.scalar_one_or_none()
        if req and req.cluster_id:
            c_res = await db.execute(select(PickupCluster).where(PickupCluster.id == req.cluster_id))
            cluster = c_res.scalar_one_or_none()

    if not cluster:
        raise HTTPException(status_code=404, detail=f"Cluster or Pickup Request not found for ID: {cluster_id}")

    # Update cluster state
    cluster.status = ClusterStatus.dispatched
    cluster.assigned_driver_name = payload.driver_name
    cluster.assigned_driver_phone = payload.driver_phone
    cluster.dispatched_at = datetime.utcnow()

    # Update all bundled waste requests
    now_str = payload.scheduled_date or datetime.utcnow().strftime("%Y-%m-%d %H:%M")
    for req in (cluster.pickup_requests or []):
        req.status = PickupStatus.pickup_scheduled
        req.assigned_driver_name = payload.driver_name
        req.assigned_driver_phone = payload.driver_phone
        req.scheduled_pickup_date = now_str
        req.scheduled_at = datetime.utcnow()

    await db.commit()
    await db.refresh(cluster)

    # Broadcast websocket update
    try:
        await ws_manager.broadcast({
            "type": "CLUSTER_DISPATCHED",
            "cluster_id": str(cluster.id),
            "locality_name": cluster.locality_name,
            "driver_name": payload.driver_name,
            "driver_phone": payload.driver_phone,
            "message": f"🚚 Driver {payload.driver_name} dispatched for {cluster.locality_name} cluster ({len(cluster.pickup_requests or [])} households)!"
        })
    except Exception:
        pass

    return {
        "message": f"Driver {payload.driver_name} successfully dispatched for cluster in {cluster.locality_name}",
        "cluster_id": str(cluster.id),
        "requests_dispatched_count": len(cluster.pickup_requests or [])
    }


@router.post("/{cluster_id}/action")
async def execute_cluster_action(
    cluster_id: str,
    payload: ClusterActionSchema,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Advance cluster status and all bundled citizen pickup requests:
    - on_the_way: Driver en route to area
    - collect: Waste collected from households
    - complete: Batch transaction finalized, Green Points awarded to users
    """
    is_admin = current_user.role == UserRole.admin if hasattr(current_user.role, 'value') else current_user.role == "admin"
    is_company = current_user.role == UserRole.company if hasattr(current_user.role, 'value') else current_user.role == "company"

    if not is_admin and not is_company:
        raise HTTPException(status_code=403, detail="Only companies and admins can execute cluster status transitions")

    try:
        cluster_uuid = uuid.UUID(str(cluster_id))
    except Exception:
        raise HTTPException(status_code=400, detail=f"Invalid cluster ID format: {cluster_id}")

    stmt = select(PickupCluster).where(PickupCluster.id == cluster_uuid)
    res = await db.execute(stmt)
    cluster = res.scalar_one_or_none()

    if not cluster:
        # Fallback: check if cluster_id is a WastePickupRequest ID
        req_res = await db.execute(select(WastePickupRequest).where(WastePickupRequest.id == cluster_uuid))
        req = req_res.scalar_one_or_none()
        if req and req.cluster_id:
            c_res = await db.execute(select(PickupCluster).where(PickupCluster.id == req.cluster_id))
            cluster = c_res.scalar_one_or_none()

    if not cluster:
        raise HTTPException(status_code=404, detail=f"Cluster or Pickup Request not found for ID: {cluster_id}")

    act = payload.action.lower().strip()

    if act == "on_the_way":
        cluster.status = ClusterStatus.dispatched
        for req in (cluster.pickup_requests or []):
            req.status = PickupStatus.on_the_way
            req.on_the_way_at = datetime.utcnow()
        msg = f"🚚 Cluster for {cluster.locality_name} marked ON THE WAY!"

    elif act in ["collect", "collected"]:
        cluster.status = ClusterStatus.dispatched
        for req in (cluster.pickup_requests or []):
            req.status = PickupStatus.collected
            req.collected_at = datetime.utcnow()
        msg = f"📦 Waste batch for {cluster.locality_name} marked COLLECTED!"

    elif act in ["complete", "completed"]:
        cluster.status = ClusterStatus.completed
        cluster.completed_at = datetime.utcnow()
        for req in (cluster.pickup_requests or []):
            req.status = PickupStatus.completed
            req.completed_at = datetime.utcnow()
            # Ensure user green points credited
            if req.user_id:
                u_res = await db.execute(select(User).where(User.id == req.user_id))
                u_obj = u_res.scalar_one_or_none()
                if u_obj:
                    u_obj.green_points += min(250, int((req.estimated_weight_ton or 0.005) * 50) + 50)
        msg = f"🎉 Cluster for {cluster.locality_name} successfully COMPLETED and payouts released!"

    elif act in ["cancel", "cancelled"]:
        cluster.status = ClusterStatus.cancelled
        for req in (cluster.pickup_requests or []):
            req.status = PickupStatus.cancelled
        msg = f"❌ Cluster for {cluster.locality_name} CANCELLED."
    else:
        raise HTTPException(status_code=400, detail=f"Invalid action: {payload.action}")

    await db.commit()
    await db.refresh(cluster)

    # Broadcast WebSocket event
    try:
        await ws_manager.broadcast({
            "type": "CLUSTER_STATUS_UPDATED",
            "cluster_id": str(cluster.id),
            "status": cluster.status.value,
            "action": act,
            "locality_name": cluster.locality_name,
            "message": msg
        })
    except Exception:
        pass

    return {
        "message": msg,
        "cluster_id": str(cluster.id),
        "new_status": cluster.status.value,
        "affected_requests": len(cluster.pickup_requests or [])
    }



@router.post("/settings/threshold")
async def update_cluster_threshold(
    payload: UpdateThresholdSchema,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Update target weight threshold (e.g. set target to 20kg, 30kg, 50kg) for accumulating clusters.
    """
    is_admin = current_user.role == UserRole.admin if hasattr(current_user.role, 'value') else current_user.role == "admin"
    is_company = current_user.role == UserRole.company if hasattr(current_user.role, 'value') else current_user.role == "company"

    if not is_admin and not is_company:
        raise HTTPException(status_code=403, detail="Only companies and admins can update cluster thresholds")

    query = select(PickupCluster).where(PickupCluster.status == ClusterStatus.accumulating)
    if payload.locality_name:
        query = query.where(func.lower(PickupCluster.locality_name).contains(payload.locality_name.lower()))

    res = await db.execute(query)
    clusters = res.scalars().all()

    updated_count = 0
    for c in clusters:
        c.target_threshold_kg = payload.target_threshold_kg
        # Re-check threshold condition
        if c.accumulated_weight_kg >= c.target_threshold_kg:
            c.status = ClusterStatus.threshold_reached
            c.threshold_reached_at = datetime.utcnow()
        updated_count += 1

    await db.commit()
    return {
        "message": f"Target threshold updated to {payload.target_threshold_kg} kg for {updated_count} active clusters.",
        "new_threshold_kg": payload.target_threshold_kg
    }


@router.get("/my-request/{pickup_id}")
async def get_citizen_cluster_progress(
    pickup_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
):
    """
    Returns real-time community pickup cluster progress for a citizen's request.
    """
    req_stmt = select(WastePickupRequest).where(WastePickupRequest.id == pickup_id)
    req_res = await db.execute(req_stmt)
    pickup_req = req_res.scalar_one_or_none()

    if not pickup_req or not pickup_req.cluster_id:
        return {
            "has_cluster": False,
            "message": "Direct pickup request (No area aggregation active)"
        }

    c_stmt = select(PickupCluster).where(PickupCluster.id == pickup_req.cluster_id)
    c_res = await db.execute(c_stmt)
    cluster = c_res.scalar_one_or_none()

    if not cluster:
        return {"has_cluster": False}

    pct = min(100.0, round((cluster.accumulated_weight_kg / max(1.0, cluster.target_threshold_kg)) * 100, 1))
    remaining = max(0.0, round(cluster.target_threshold_kg - cluster.accumulated_weight_kg, 2))

    req_status_str = pickup_req.status.value if hasattr(pickup_req.status, 'value') else str(pickup_req.status)
    effective_status = cluster.status.value if hasattr(cluster.status, 'value') else str(cluster.status)
    if effective_status == "dispatched" and req_status_str in ["on_the_way", "collected", "completed"]:
        effective_status = req_status_str

    return {
        "has_cluster": True,
        "cluster_id": str(cluster.id),
        "locality_name": cluster.locality_name,
        "waste_category": cluster.waste_category,
        "accumulated_weight_kg": round(cluster.accumulated_weight_kg, 2),
        "target_threshold_kg": cluster.target_threshold_kg,
        "remaining_weight_kg": remaining,
        "percentage_complete": pct,
        "status": effective_status,
        "request_status": req_status_str,
        "assigned_driver_name": cluster.assigned_driver_name,
        "assigned_driver_phone": cluster.assigned_driver_phone,
        "total_households_in_cluster": len(cluster.pickup_requests or [])
    }

