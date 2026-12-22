import re
from datetime import datetime
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func

from app.models.cluster import PickupCluster, ClusterStatus
from app.models.requirement import WastePickupRequest, PickupStatus
from app.services.websocket_manager import ws_manager


def extract_locality(address: str) -> str:
    """
    Helper function to extract locality/society/area from an address string.
    Example: 'Flat 402, Shivam Apartments, Navrangpura, Ahmedabad - 380009' -> 'Navrangpura, Ahmedabad'
    """
    if not address:
        return "Central City Zone"

    # Remove pincodes
    clean_addr = re.sub(r'\b\d{6}\b', '', address).strip()

    # Split by commas or dashes
    parts = [p.strip() for p in re.split(r'[,|-]', clean_addr) if p.strip()]

    if len(parts) >= 2:
        # Return last 2 meaningful parts (e.g. Area, City)
        return f"{parts[-2]}, {parts[-1]}"
    elif len(parts) == 1:
        return parts[0]
    return "Central City Zone"


async def assign_request_to_cluster(
    db: AsyncSession,
    pickup_request: WastePickupRequest,
    target_threshold_kg: float = 30.0
) -> PickupCluster:
    """
    Automatically groups a citizen's pickup request into an active area cluster.
    If accumulated weight reaches target_threshold_kg (20-50kg), flags the cluster as threshold_reached.
    """
    # 1. Calculate weight in KG (estimated_weight_ton * 1000)
    request_weight_kg = (pickup_request.counter_weight_ton or pickup_request.estimated_weight_ton or 0.005) * 1000.0
    if request_weight_kg <= 0:
        request_weight_kg = 5.0 # default 5kg for small residential requests

    locality = extract_locality(pickup_request.pickup_address)
    category = pickup_request.waste_category or "General Recyclables"
    company_name = (pickup_request.company_name or "EcoVision Logistics Network").strip()

    # 2. Search for existing accumulating cluster for this area + waste category + SPECIFIC COMPANY
    stmt = select(PickupCluster).where(
        and_(
            PickupCluster.locality_name == locality,
            PickupCluster.waste_category == category,
            func.lower(PickupCluster.company_name) == func.lower(company_name),
            PickupCluster.status == ClusterStatus.accumulating
        )
    ).order_by(PickupCluster.created_at.desc())

    res = await db.execute(stmt)
    cluster = res.scalars().first()

    # 3. If no active cluster exists, create a new one
    if not cluster:
        cluster = PickupCluster(
            locality_name=locality,
            waste_category=category,
            company_name=company_name,
            target_threshold_kg=target_threshold_kg,
            accumulated_weight_kg=0.0,
            status=ClusterStatus.accumulating
        )
        db.add(cluster)
        await db.flush()

    # 4. Add request weight to cluster
    cluster.accumulated_weight_kg += request_weight_kg
    pickup_request.cluster_id = cluster.id

    # 5. Check threshold condition
    if cluster.accumulated_weight_kg >= cluster.target_threshold_kg:
        cluster.status = ClusterStatus.threshold_reached
        cluster.threshold_reached_at = datetime.utcnow()
        
        # Broadcast real-time websocket update if active
        try:
            await ws_manager.broadcast({
                "type": "CLUSTER_THRESHOLD_REACHED",
                "cluster_id": str(cluster.id),
                "locality_name": cluster.locality_name,
                "waste_category": cluster.waste_category,
                "accumulated_weight_kg": cluster.accumulated_weight_kg,
                "target_threshold_kg": cluster.target_threshold_kg,
                "message": f"🚀 Cluster Threshold Reached! {cluster.locality_name} ({cluster.accumulated_weight_kg}kg) is ready for driver dispatch."
            })
        except Exception:
            pass

    await db.commit()
    await db.refresh(cluster)
    return cluster
