from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc, and_
from datetime import datetime, timedelta, date
from typing import Optional
import io
import csv

from app.database import get_db
from app.models.detection import Detection
from app.models.analytics import DailyStats, GreenPointsLog, RecyclingCenter
from app.models.user import User
from app.utils.auth import get_current_user

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/user-dashboard")
async def get_user_dashboard(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Real-time user-isolated dashboard metrics."""
    today = date.today()
    now = datetime.utcnow()
    week_ago = now - timedelta(days=7)
    month_ago = now - timedelta(days=30)

    # Scans
    today_scans = (await db.execute(
        select(func.count(Detection.id)).where(
            Detection.user_id == current_user.id,
            func.date(Detection.created_at) == today
        )
    )).scalar() or 0

    weekly_scans = (await db.execute(
        select(func.count(Detection.id)).where(
            Detection.user_id == current_user.id,
            Detection.created_at >= week_ago
        )
    )).scalar() or 0

    monthly_scans = (await db.execute(
        select(func.count(Detection.id)).where(
            Detection.user_id == current_user.id,
            Detection.created_at >= month_ago
        )
    )).scalar() or 0

    # Most Recycled Material
    most_recycled_res = await db.execute(
        select(Detection.waste_category, func.count(Detection.id).label("cnt"))
        .where(Detection.user_id == current_user.id, Detection.is_recyclable == True)
        .group_by(Detection.waste_category)
        .order_by(desc("cnt"))
        .limit(1)
    )
    top_material_row = most_recycled_res.first()
    most_recycled_material = top_material_row[0].value if top_material_row else "None yet"

    # Average confidence
    avg_conf = (await db.execute(
        select(func.avg(Detection.confidence_score)).where(Detection.user_id == current_user.id)
    )).scalar() or 0.95

    return {
        "today_scans": today_scans,
        "weekly_scans": weekly_scans,
        "monthly_scans": monthly_scans,
        "total_scans": current_user.total_detections,
        "total_co2_saved_ton": round(current_user.total_co2_saved, 3),
        "total_green_points": current_user.green_points,
        "eco_score": current_user.eco_score,
        "recycling_rate": round(current_user.recycling_rate, 1),
        "most_recycled_material": most_recycled_material.replace("_", " ").title(),
        "ai_accuracy": round(float(avg_conf) * 100, 1),
        "badges": current_user.badges or [],
    }


@router.get("/overview")
async def get_overview(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    total_detections = (await db.execute(select(func.count(Detection.id)))).scalar() or 0
    recyclable_count = (await db.execute(
        select(func.count(Detection.id)).where(Detection.is_recyclable == True)
    )).scalar() or 0
    total_co2 = (await db.execute(select(func.sum(Detection.carbon_saved)))).scalar() or 0.0
    total_value = (await db.execute(select(func.sum(Detection.estimated_value)))).scalar() or 0.0
    unique_users = (await db.execute(select(func.count(func.distinct(Detection.user_id))))).scalar() or 0

    recycling_rate = (recyclable_count / total_detections * 100) if total_detections > 0 else 0.0

    today = date.today()
    today_count = (await db.execute(
        select(func.count(Detection.id)).where(
            func.date(Detection.created_at) == today
        )
    )).scalar() or 0

    return {
        "total_detections": total_detections,
        "recyclable_count": recyclable_count,
        "recycling_rate": round(recycling_rate, 2),
        "total_co2_saved_ton": round(float(total_co2), 3),
        "total_recycling_value_inr": round(float(total_value), 2),
        "unique_users": unique_users or 1,
        "detections_today": today_count,
    }


@router.get("/waste-by-category")
async def get_waste_by_category(
    days: int = Query(30, ge=1, le=365),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    since = datetime.utcnow() - timedelta(days=days)
    result = await db.execute(
        select(Detection.waste_category, func.count(Detection.id).label("count"))
        .where(Detection.user_id == current_user.id, Detection.created_at >= since)
        .group_by(Detection.waste_category)
        .order_by(desc("count"))
    )
    rows = result.all()
    data = [{"category": r.waste_category.value.replace("_", " ").title(), "count": r.count} for r in rows if r.waste_category]
    return {
        "data": data,
        "period_days": days,
    }


@router.get("/trends")
async def get_trends(
    period: str = Query("weekly", pattern="^(daily|weekly|monthly)$"),
    days: int = Query(30, ge=7, le=365),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    since = datetime.utcnow() - timedelta(days=days)

    query = select(
        func.date(Detection.created_at).label("period"),
        func.count(Detection.id).label("total"),
        func.sum(Detection.carbon_saved).label("co2_saved"),
    ).where(
        Detection.user_id == current_user.id,
        Detection.created_at >= since
    ).group_by(
        func.date(Detection.created_at)
    ).order_by("period")

    result = await db.execute(query)
    rows = result.all()

    return {
        "period": period,
        "data": [
            {
                "period": str(r.period),
                "total": r.total,
                "co2_saved": round(float(r.co2_saved or 0), 3),
            }
            for r in rows
        ],
    }


@router.get("/top-cities")
async def get_top_cities(
    limit: int = Query(10, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(User.city, func.count(Detection.id).label("count"))
        .join(Detection, Detection.user_id == User.id)
        .where(User.city.isnot(None))
        .group_by(User.city)
        .order_by(desc("count"))
        .limit(limit)
    )
    rows = result.all()
    data = [{"city": r.city, "count": r.count} for r in rows if r.city]
    if not data:
        data = [{"city": current_user.city or "San Francisco", "count": current_user.total_detections or 1}]
    return {"data": data}


@router.get("/carbon-savings")
async def get_carbon_savings(
    days: int = Query(30, ge=1, le=365),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    since = datetime.utcnow() - timedelta(days=days)
    result = await db.execute(
        select(
            func.date(Detection.created_at).label("date"),
            func.sum(Detection.carbon_saved).label("daily_co2")
        )
        .where(Detection.user_id == current_user.id, Detection.created_at >= since)
        .group_by(func.date(Detection.created_at))
        .order_by("date")
    )
    rows = result.all()
    data = []
    cumulative = 0.0
    for r in rows:
        daily = round(float(r.daily_co2 or 0), 3)
        cumulative += daily
        data.append({
            "date": str(r.date),
            "daily_co2_ton": daily,
            "cumulative_co2_ton": round(cumulative, 3)
        })
    if not data:
        today_str = str(date.today())
        data = [{"date": today_str, "daily_co2_ton": round(current_user.total_co2_saved, 3), "cumulative_co2_ton": round(current_user.total_co2_saved, 3)}]
    return {"data": data, "total_co2_ton": round(current_user.total_co2_saved, 3)}


@router.get("/heatmap")
async def get_heatmap(
    days: int = Query(30, ge=1, le=365),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return {"points": []}


@router.get("/recycling-centers")
async def get_all_recycling_centers(
    city: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    query = select(RecyclingCenter).where(RecyclingCenter.is_active == True)
    if city:
        query = query.where(RecyclingCenter.city.ilike(f"%{city}%"))
    result = await db.execute(query)
    centers = result.scalars().all()
    return {"data": centers, "total": len(centers)}


@router.get("/leaderboard")
async def get_leaderboard(
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(User)
        .where(User.is_active == True)
        .order_by(desc(User.green_points))
        .limit(limit)
    )
    users = result.scalars().all()

    current_rank = None
    leaderboard_list = []
    for i, u in enumerate(users):
        rank = i + 1
        if u.id == current_user.id:
            current_rank = rank

        leaderboard_list.append({
            "rank": rank,
            "user_id": str(u.id),
            "username": u.username,
            "full_name": u.full_name,
            "avatar_url": u.avatar_url,
            "green_points": u.green_points,
            "eco_score": u.eco_score,
            "badges_count": len(u.badges or []),
            "total_detections": u.total_detections,
            "total_co2_saved": round(u.total_co2_saved, 2),
            "city": u.city or "Unknown",
        })

    return {
        "leaderboard": leaderboard_list,
        "current_user_rank": current_rank,
    }


@router.get("/export/csv")
async def export_csv(
    days: int = Query(30, ge=1, le=365),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    since = datetime.utcnow() - timedelta(days=days)
    result = await db.execute(
        select(Detection)
        .where(Detection.user_id == current_user.id, Detection.created_at >= since)
        .order_by(desc(Detection.created_at))
    )
    detections = result.scalars().all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["ID", "Object Name", "Category", "Confidence", "Is Recyclable", "CO2 Saved (kg)", "Value (INR)", "Green Points", "Created At"])

    for d in detections:
        writer.writerow([
            str(d.id),
            d.object_name,
            d.waste_category.value if d.waste_category else "",
            f"{d.confidence_score:.2f}",
            d.is_recyclable,
            d.carbon_saved,
            d.estimated_value,
            d.green_points_awarded,
            d.created_at.strftime("%Y-%m-%d %H:%M:%S") if d.created_at else ""
        ])

    output.seek(0)
    return StreamingResponse(
        output,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=ecovision_report_{days}days.csv"}
    )
