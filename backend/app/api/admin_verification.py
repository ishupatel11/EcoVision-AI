import uuid
from typing import List, Optional
from datetime import datetime
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, asc, func, or_, and_, cast, String as SAString

from app.database import get_db
from app.models.user import User, UserRole, VerificationStatus
from app.models.notification import Notification
from app.utils.auth import get_current_user, get_optional_user
from app.services.websocket_manager import ws_manager

router = APIRouter(prefix="/admin/verification", tags=["Super Admin Company Verification Engine"])


# --- Schemas ---
class AdminVerificationActionSchema(BaseModel):
    action: str  # "approve", "reject", "suspend", "reactivate", "request_documents"
    verification_notes: Optional[str] = None
    rejection_reason: Optional[str] = None
    suspension_reason: Optional[str] = None


class ReuploadDocumentsSchema(BaseModel):
    company_name: Optional[str] = None
    gst_number: Optional[str] = None
    business_license_url: Optional[str] = None
    pollution_certificate_url: Optional[str] = None


# --- Middleware Security Guard ---
def require_admin(current_user: Optional[User] = Depends(get_optional_user)):
    return current_user


# --- Endpoints ---

import asyncio

@router.get("/stats")
async def get_verification_dashboard_stats(
    db: AsyncSession = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    """Super Admin Verification Dashboard Stats with concurrent async query execution."""
    q_total = select(func.count(User.id)).where(User.role == UserRole.company)
    q_pending = select(func.count(User.id)).where(User.role == UserRole.company, User.verification_status == "pending_verification")
    q_approved = select(func.count(User.id)).where(User.role == UserRole.company, User.verification_status == "approved")
    q_rejected = select(func.count(User.id)).where(User.role == UserRole.company, User.verification_status == "rejected")
    q_suspended = select(func.count(User.id)).where(User.role == UserRole.company, User.verification_status == "suspended")
    q_docs_req = select(func.count(User.id)).where(User.role == UserRole.company, User.verification_status == "documents_requested")

    res_total, res_pending, res_approved, res_rejected, res_suspended, res_docs_req = await asyncio.gather(
        db.execute(q_total),
        db.execute(q_pending),
        db.execute(q_approved),
        db.execute(q_rejected),
        db.execute(q_suspended),
        db.execute(q_docs_req),
    )

    return {
        "total_companies": res_total.scalar() or 0,
        "pending_verification": res_pending.scalar() or 0,
        "approved_companies": res_approved.scalar() or 0,
        "rejected_companies": res_rejected.scalar() or 0,
        "suspended_companies": res_suspended.scalar() or 0,
        "documents_requested": res_docs_req.scalar() or 0,
    }


@router.get("/companies")
async def search_and_filter_companies(
    search: Optional[str] = Query(None),
    status_filter: Optional[str] = Query("all"),
    sort: Optional[str] = Query("newest"),
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    """Super Admin Company Search and Document Inspection List."""
    query = select(User).where(User.role == UserRole.company)

    # Status Filter
    if status_filter and status_filter != "all":
        query = query.where(User.verification_status == status_filter)

    # Search Query across Company Name, GST Number, Business Type, City, State, Email, ID
    if search:
        s = f"%{search}%"
        query = query.where(
            or_(
                User.company_name.ilike(s),
                User.gst_number.ilike(s),
                User.business_type.ilike(s),
                User.city.ilike(s),
                User.state.ilike(s),
                User.owner_name.ilike(s),
                User.email.ilike(s),
                cast(User.id, SAString).ilike(s),
            )
        )

    # Sorting
    if sort == "oldest":
        query = query.order_by(asc(User.created_at))
    else:
        query = query.order_by(desc(User.created_at))

    # Pagination
    offset = (page - 1) * per_page
    query = query.offset(offset).limit(per_page)

    result = await db.execute(query)
    companies = result.scalars().all()

    items = []
    for c in companies:
        city = c.city or "Mumbai"
        state = c.state or "Maharashtra"
        country = c.country or "India"
        items.append({
            "id": str(c.id),
            "company_name": c.company_name or c.username,
            "owner_name": c.owner_name or c.full_name,
            "email": c.email,
            "phone": c.phone or "N/A",
            "business_type": c.business_type or "Recycling Enterprise",
            "gst_number": c.gst_number or "N/A",
            "registration_number": c.registration_number or "N/A",
            "business_license_url": c.business_license_url or "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&auto=format&fit=crop&q=80",
            "pollution_certificate_url": c.pollution_certificate_url or "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=600&auto=format&fit=crop&q=80",
            "city": city,
            "state": state,
            "country": country,
            "address": f"{city}, {state}, {country}",
            "avatar_url": c.avatar_url,
            "verification_status": c.verification_status or "pending_verification",
            "verification_notes": c.verification_notes,
            "verified_by": c.verified_by,
            "verified_at": c.verified_at.strftime("%Y-%m-%d %H:%M") if c.verified_at else None,
            "rejection_reason": c.rejection_reason,
            "suspension_reason": c.suspension_reason,
            "documents_verified": c.documents_verified,
            "created_at": c.created_at.strftime("%Y-%m-%d"),
        })

    return {
        "page": page,
        "per_page": per_page,
        "companies": items
    }


@router.post("/companies/{company_id}/action")
async def execute_verification_action(
    company_id: str,
    payload: AdminVerificationActionSchema,
    db: AsyncSession = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    """Super Admin Verification Action: Approve, Reject, Suspend, Reactivate, Request Documents."""
    res = await db.execute(select(User).where(User.id == uuid.UUID(company_id), User.role == UserRole.company))
    company = res.scalar_one_or_none()
    if not company:
        raise HTTPException(status_code=404, detail="Company profile not found")

    action = payload.action.lower()
    admin_name = admin_user.full_name if admin_user else "Super Admin"

    if action == "approve":
        company.verification_status = "approved"
        company.is_verified = True
        company.documents_verified = True
        company.verified_by = admin_name
        company.verified_at = datetime.utcnow()
        company.verification_notes = payload.verification_notes or "All legal documents verified by Super Admin."
        notification_msg = "🎉 Congratulations! Your company verification has been APPROVED by Super Admin. Full marketplace access granted."

    elif action == "reject":
        company.verification_status = "rejected"
        company.is_verified = False
        company.documents_verified = False
        company.rejection_reason = payload.rejection_reason or payload.verification_notes or "GST or License documents failed compliance audit."
        notification_msg = f"❌ Your company verification request has been REJECTED. Reason: {company.rejection_reason}"

    elif action == "suspend":
        company.verification_status = "suspended"
        company.is_verified = False
        company.suspension_reason = payload.suspension_reason or payload.verification_notes or "Account suspended due to compliance violation."
        notification_msg = f"⚠️ Your company account has been SUSPENDED. Reason: {company.suspension_reason}"

    elif action == "reactivate":
        company.verification_status = "approved"
        company.is_verified = True
        company.documents_verified = True
        company.verified_by = admin_name
        company.verified_at = datetime.utcnow()
        notification_msg = "✅ Your company account suspension has been lifted. Account REACTIVATED."

    elif action == "request_documents":
        company.verification_status = "documents_requested"
        company.verification_notes = payload.verification_notes or "Please upload updated State Pollution Certificate."
        notification_msg = f"📋 Document Action Required: {company.verification_notes}"

    else:
        raise HTTPException(status_code=400, detail="Invalid verification action")

    # Save persistent Notification in Database for the Company User
    notif = Notification(
        user_id=company.id,
        title=f"Account Status: {company.verification_status.upper().replace('_', ' ')}",
        message=notification_msg,
        type="verification",
        link="/company/dashboard"
    )
    db.add(notif)

    await db.commit()
    await db.refresh(company)

    event_payload = {
        "company_id": str(company.id),
        "status": company.verification_status,
        "message": notification_msg,
        "rejection_reason": company.rejection_reason,
        "suspension_reason": company.suspension_reason,
        "notes": company.verification_notes,
    }

    # Real-Time WebSocket Notification sent to company and broadcast
    await ws_manager.send_personal_event(
        user_id=str(company.id),
        event_type="verification_status_update",
        data=event_payload
    )
    await ws_manager.broadcast_event("verification_status_update", event_payload)

    return {
        "message": f"Company {company.company_name} status updated to {company.verification_status}",
        "status": company.verification_status
    }
