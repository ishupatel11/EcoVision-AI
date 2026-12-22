from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime
import asyncio
import uuid

from app.database import get_db
from app.models.user import User
from app.schemas.user import (
    UserCreate, UserLogin, UserResponse, UserUpdate, Token, 
    PasswordReset, PasswordResetConfirm, PasswordChange, SocialLoginSchema
)
from app.utils.auth import (
    get_password_hash, verify_password,
    create_access_token, create_refresh_token, verify_token,
    get_current_user,
)
from app.services.notification_service import notification_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=Token, status_code=status.HTTP_201_CREATED)
async def register(
    user_data: UserCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    normalized_email = user_data.email.strip().lower()
    result = await db.execute(select(User).where(func.lower(User.email) == normalized_email))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")

    if not user_data.username:
        raw_name = user_data.company_name or user_data.full_name or normalized_email.split("@")[0]
        clean_name = "".join(c for c in raw_name.lower() if c.isalnum() or c in ("_", "-")).replace(" ", "_")
        user_data.username = clean_name[:30] if len(clean_name) >= 3 else f"comp_{uuid.uuid4().hex[:6]}"

    # Check if username is taken, append suffix if so
    u_check = await db.execute(select(User).where(func.lower(User.username) == user_data.username.lower()))
    if u_check.scalar_one_or_none():
        user_data.username = f"{user_data.username[:24]}_{uuid.uuid4().hex[:4]}"

    verification_token = str(uuid.uuid4())

    from app.models.user import UserRole as _UserRole

    # Determine role: company or default user
    is_company = user_data.role == "company"

    hashed_pw = await asyncio.to_thread(get_password_hash, user_data.password)

    user = User(
        email=normalized_email,
        username=user_data.username,
        full_name=user_data.full_name,
        phone=user_data.phone,
        hashed_password=hashed_pw,
        city=user_data.city,
        state=user_data.state,
        country=user_data.country,
        email_verification_token=verification_token,
        is_verified=False,
        role=_UserRole.company if is_company else _UserRole.user,
    )

    # For company registrations, populate all company-specific fields and set initial status
    if is_company:
        user.company_name = user_data.company_name
        user.owner_name = user_data.owner_name
        user.business_type = user_data.business_type
        user.gst_number = user_data.gst_number
        user.registration_number = user_data.registration_number
        user.business_license_url = user_data.business_license_url
        user.pollution_certificate_url = user_data.pollution_certificate_url
        # Initial state: pending verification, marketplace disabled, documents awaiting review
        user.verification_status = "pending_verification"
        user.documents_verified = False

    db.add(user)
    await db.commit()
    await db.refresh(user)

    access_token = create_access_token({"sub": str(user.id), "role": user.role.value})
    refresh_token = create_refresh_token({"sub": str(user.id)})

    background_tasks.add_task(
        notification_service.send_welcome_email, user.email, user.full_name
    )

    return Token(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserResponse.model_validate(user),
    )


@router.post("/login", response_model=Token)
async def login(credentials: UserLogin, db: AsyncSession = Depends(get_db)):
    normalized_email = credentials.email.strip().lower()
    result = await db.execute(select(User).where(func.lower(User.email) == normalized_email))
    user = result.scalar_one_or_none()

    password_ok = await asyncio.to_thread(verify_password, credentials.password, user.hashed_password) if user else False
    if not user or not password_ok:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated")

    user.last_login = datetime.utcnow()
    await db.commit()
    await db.refresh(user)

    access_token = create_access_token({"sub": str(user.id), "role": user.role.value})
    refresh_token = create_refresh_token({"sub": str(user.id)})

    return Token(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserResponse.model_validate(user),
    )


@router.post("/social", response_model=Token)
async def social_login(payload: SocialLoginSchema, db: AsyncSession = Depends(get_db)):
    """Authenticates or creates user via Google / Apple Social OAuth flow."""
    normalized_email = payload.email.strip().lower()
    result = await db.execute(select(User).where(func.lower(User.email) == normalized_email))
    user = result.scalar_one_or_none()

    from app.models.user import UserRole as _UserRole

    if not user:
        base_username = normalized_email.split("@")[0].lower().replace(".", "_")
        username = base_username
        existing_u = await db.execute(select(User).where(func.lower(User.username) == username.lower()))
        if existing_u.scalar_one_or_none():
            username = f"{base_username}_{uuid.uuid4().hex[:4]}"

        target_role = _UserRole.company if payload.role == "company" else _UserRole.admin if payload.role == "admin" else _UserRole.user

        random_pw = await asyncio.to_thread(get_password_hash, uuid.uuid4().hex)
        user = User(
            email=normalized_email,
            username=username,
            full_name=payload.full_name or normalized_email.split("@")[0].capitalize(),
            hashed_password=random_pw,
            is_verified=True,
            avatar_url=payload.avatar_url,
            role=target_role,
        )
        db.add(user)
        await db.flush()
        await db.refresh(user)

    user.last_login = datetime.utcnow()
    await db.commit()
    await db.refresh(user)

    access_token = create_access_token({"sub": str(user.id), "role": user.role.value})
    refresh_token = create_refresh_token({"sub": str(user.id)})

    return Token(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserResponse.model_validate(user),
    )


@router.get("/google/url")
async def get_google_auth_url(role: Optional[str] = "user"):
    """Returns official Google OAuth 2.0 Authorization URL."""
    from app.config import settings
    frontend_base = settings.FRONTEND_URL.rstrip("/")
    redirect_uri = f"{frontend_base}/auth/callback/google"
    scope = "openid email profile"
    url = (
        f"https://accounts.google.com/o/oauth2/v2/auth?"
        f"client_id={settings.GOOGLE_CLIENT_ID}&"
        f"redirect_uri={redirect_uri}&"
        f"response_type=code&"
        f"scope={scope}&"
        f"prompt=select_account&"
        f"state={role}"
    )
    return {"url": url}


@router.get("/apple/url")
async def get_apple_auth_url(role: Optional[str] = "user"):
    """Returns official Apple ID Authorization URL."""
    from app.config import settings
    frontend_base = settings.FRONTEND_URL.rstrip("/")
    redirect_uri = f"{frontend_base}/auth/callback/apple"
    scope = "name email"
    url = (
        f"https://appleid.apple.com/auth/authorize?"
        f"client_id={settings.APPLE_CLIENT_ID}&"
        f"redirect_uri={redirect_uri}&"
        f"response_type=code%20id_token&"
        f"response_mode=form_post&"
        f"scope={scope}&"
        f"state={role}"
    )
    return {"url": url}


@router.post("/logout", status_code=200)
async def logout(current_user: User = Depends(get_current_user)):
    # Clean token invalidation response
    return {"message": "Logged out successfully"}


@router.post("/refresh", response_model=dict)
async def refresh_token(data: dict, db: AsyncSession = Depends(get_db)):
    token = data.get("refresh_token")
    if not token:
        raise HTTPException(status_code=400, detail="refresh_token required")
    payload = verify_token(token, "refresh")
    user_id = payload.get("sub")
    result = await db.execute(select(User).where(User.id == uuid.UUID(user_id)))
    user = result.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    new_access = create_access_token({"sub": str(user.id), "role": user.role.value})
    return {"access_token": new_access, "token_type": "bearer"}


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    return UserResponse.model_validate(current_user)


@router.put("/me", response_model=UserResponse)
async def update_me(
    update_data: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    for field, value in update_data.model_dump(exclude_none=True).items():
        setattr(current_user, field, value)
    current_user.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(current_user)
    return UserResponse.model_validate(current_user)


@router.post("/change-password", status_code=200)
async def change_password(
    data: PasswordChange,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not await asyncio.to_thread(verify_password, data.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    current_user.hashed_password = await asyncio.to_thread(get_password_hash, data.new_password)
    current_user.updated_at = datetime.utcnow()
    await db.commit()
    return {"message": "Password changed successfully"}


@router.post("/verify-email", status_code=200)
async def verify_email(
    token: str,
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(User).where(User.email_verification_token == token))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid or expired verification token")
    user.is_verified = True
    user.email_verification_token = None
    await db.commit()
    return {"message": "Email verified successfully"}


@router.post("/forgot-password", status_code=200)
async def forgot_password(data: PasswordReset, db: AsyncSession = Depends(get_db)):
    normalized_email = data.email.strip().lower()
    result = await db.execute(select(User).where(func.lower(User.email) == normalized_email))
    user = result.scalar_one_or_none()
    if user:
        from app.config import settings
        token = create_access_token({"sub": str(user.id), "purpose": "reset"})
        reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={token}"
        html = f"""<html><body>
          <h2>Reset your EcoVision AI password</h2>
          <p>Click the link below (valid for 60 minutes):</p>
          <a href="{reset_url}">Reset Password</a>
        </body></html>"""
        await notification_service.send_email(user.email, "Reset your password", html)
    return {"message": "If that email exists, a reset link has been sent."}


@router.post("/reset-password", status_code=200)
async def reset_password(data: PasswordResetConfirm, db: AsyncSession = Depends(get_db)):
    payload = verify_token(data.token)
    if payload.get("purpose") != "reset":
        raise HTTPException(status_code=400, detail="Invalid reset token")
    user_id = payload.get("sub")
    result = await db.execute(select(User).where(User.id == uuid.UUID(user_id)))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.hashed_password = await asyncio.to_thread(get_password_hash, data.new_password)
    user.updated_at = datetime.utcnow()
    await db.commit()
    return {"message": "Password reset successfully"}
