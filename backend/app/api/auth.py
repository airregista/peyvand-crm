import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from redis.asyncio import Redis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_otp_service, require_role
from app.core.config import settings
from app.core.database import get_db
from app.core.redis import get_redis
from app.core.security import create_access_token, create_refresh_token, decode_token
from app.core.token_denylist import is_revoked, revoke_token
from app.models.user import User, UserRole
from app.schemas.auth import (
    OtpRequest,
    OtpVerifyRequest,
    TokenRefreshResponse,
    TokenResponse,
    UserApprovalRequest,
    UserResponse,
    UserUpdateRequest,
)
from app.services.otp_service import OtpService
from app.services.user_service import UserService

router = APIRouter(prefix="/auth", tags=["Authentication"])

ACCESS_COOKIE = "peyvand_access"
REFRESH_COOKIE = "peyvand_refresh"


def _set_auth_cookies(response: Response, access_token: str, refresh_token: str | None = None) -> None:
    """plan 024: tokens ride HttpOnly cookies; JS never reads them.
    The refresh cookie is scoped to the auth endpoints; the access cookie
    covers every /api/v1 route deps.get_current_user protects."""
    common = {
        "httponly": True,
        "secure": settings.COOKIE_SECURE,
        "samesite": settings.COOKIE_SAMESITE,
        "domain": settings.COOKIE_DOMAIN,
    }
    response.set_cookie(
        ACCESS_COOKIE,
        access_token,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
        **common,
    )
    if refresh_token:
        response.set_cookie(
            REFRESH_COOKIE,
            refresh_token,
            max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
            path="/api/v1/auth",
            **common,
        )


@router.post("/otp/request")
async def request_otp(
    payload: OtpRequest,
    otp_service: OtpService = Depends(get_otp_service),
    db: AsyncSession = Depends(get_db),
):
    code = await otp_service.request_otp(payload.phone)

    return {
        "status": "success",
        "message": f"کد تایید یکبار مصرف به شماره {payload.phone} ارسال شد.",
        "expires_in_seconds": 120,
    }


@router.post("/otp/verify", response_model=TokenResponse)
async def verify_otp(
    payload: OtpVerifyRequest,
    response: Response,
    otp_service: OtpService = Depends(get_otp_service),
    db: AsyncSession = Depends(get_db),
):
    # Verify OTP against Redis
    await otp_service.verify_otp(payload.phone, payload.code)

    # Lookup user
    result = await db.execute(select(User).where(User.phone == payload.phone))
    user = result.scalar_one_or_none()

    if not user:
        # Auto-register as sales_agent with is_active=False (awaits admin approval)
        user = User(
            phone=payload.phone,
            full_name=payload.full_name or "کاربر جدید",
            role=UserRole.SALES_AGENT,
            is_active=False,
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="ثبت نام شما با موفقیت انجام شد؛ حساب کاربری شما پس از تایید توسط مدیر سیستم فعال خواهد شد.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="حساب کاربری شما غیرفعال یا در انتظار تایید مدیر سیستم است.",
        )

    # Create tokens — they travel as HttpOnly cookies, never in the body (plan 024)
    access_token = create_access_token({"sub": str(user.id), "role": user.role.value})
    refresh_token = create_refresh_token({"sub": str(user.id)})
    _set_auth_cookies(response, access_token, refresh_token)

    return TokenResponse(
        user=UserResponse(
            id=user.id,
            phone=user.phone,
            full_name=user.full_name,
            email=user.email,
            role=user.role.value if isinstance(user.role, UserRole) else str(user.role),
            is_active=user.is_active,
            monthly_quota=float(user.monthly_quota) if user.monthly_quota is not None else None,
        ),
    )


@router.post("/refresh", response_model=TokenRefreshResponse)
async def refresh_access_token(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
):
    """Renew the access token from the peyvand_refresh cookie (plan 024).
    Clean cut: the body refresh_token channel is gone."""
    refresh_cookie = request.cookies.get(REFRESH_COOKIE)
    if not refresh_cookie:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="توکن تجدید یافت نشد. لطفاً مجدداً وارد شوید.",
        )

    token_payload = decode_token(refresh_cookie)
    if token_payload.get("type") != "refresh":
        # Contracts §1.1: access tokens are not accepted at the renewal endpoint
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="توکن دسترسی در این اندپوینت پذیرفته نمی‌شود.",
        )
    if await is_revoked(redis, token_payload):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="توکن تجدید باطل شده است. لطفاً مجدداً وارد شوید.",
        )
    user_id_str: str | None = token_payload.get("sub")
    if not user_id_str:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="توکن تجدید فاقد شناسه کاربر است.",
        )

    try:
        user_id = uuid.UUID(user_id_str)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="شناسه کاربر در توکن تجدید نامعتبر است.",
        )

    result = await db.execute(
        select(User).where(User.id == user_id, User.deleted_at.is_(None))
    )
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="کاربر مرتبط با این توکن یافت نشد یا حذف شده است.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="حساب کاربری شما غیرفعال یا در انتظار تایید مدیر سیستم است.",
        )

    new_access_token = create_access_token(
        {"sub": str(user.id), "role": user.role.value if isinstance(user.role, UserRole) else str(user.role)}
    )

    # Refresh-token rotation: revoke the old jti BEFORE issuing new tokens,
    # so a replayed old refresh cookie is denied (plan 026)
    await revoke_token(redis, token_payload)
    new_refresh_token = create_refresh_token({"sub": str(user.id)})
    _set_auth_cookies(response, new_access_token, new_refresh_token)

    return TokenRefreshResponse(
        ok=True,
        expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
    )


@router.post("/logout")
async def logout(
    request: Request,
    response: Response,
    redis: Redis = Depends(get_redis),
):
    """plan 026: clear both auth cookies AND revoke both tokens' jti into the
    Redis denylist (per-token TTL = remaining life). Malformed/expired cookies
    are silently ignored — logout never fails on a bad cookie."""
    common = {
        "httponly": True,
        "secure": settings.COOKIE_SECURE,
        "samesite": settings.COOKIE_SAMESITE,
        "domain": settings.COOKIE_DOMAIN,
    }
    for name in (ACCESS_COOKIE, REFRESH_COOKIE):
        cookie = request.cookies.get(name)
        if not cookie:
            continue
        try:
            payload = decode_token(cookie)
        except HTTPException:
            continue  # expired or garbage cookie: already unusable, nothing to revoke
        await revoke_token(redis, payload)
    response.delete_cookie(ACCESS_COOKIE, path="/", **common)
    response.delete_cookie(REFRESH_COOKIE, path="/api/v1/auth", **common)
    return {"ok": True}


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    return UserResponse(
        id=current_user.id,
        phone=current_user.phone,
        full_name=current_user.full_name,
        email=current_user.email,
        role=current_user.role.value if isinstance(current_user.role, UserRole) else str(current_user.role),
        is_active=current_user.is_active,
        monthly_quota=float(current_user.monthly_quota) if current_user.monthly_quota is not None else None,
    )


@router.get("/pending-users", response_model=List[UserResponse])
async def list_pending_users(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN])),
):
    result = await db.execute(
        select(User).where(User.is_active == False, User.deleted_at.is_(None))
    )
    users = result.scalars().all()
    return [
        UserResponse(
            id=u.id,
            phone=u.phone,
            full_name=u.full_name,
            email=u.email,
            role=u.role.value if isinstance(u.role, UserRole) else str(u.role),
            is_active=u.is_active,
            monthly_quota=float(u.monthly_quota) if u.monthly_quota is not None else None,
        )
        for u in users
    ]


@router.patch("/users/{user_id}/approve", response_model=UserResponse)
async def approve_user(
    user_id: uuid.UUID,
    payload: UserApprovalRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN])),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="کاربر مورد نظر یافت نشد.",
        )

    user.is_active = payload.is_active
    if payload.role:
        try:
            user.role = UserRole(payload.role)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"نقش نامعتبر است. نقش‌های مجاز: {[r.value for r in UserRole]}",
            )

    await db.commit()
    await db.refresh(user)

    return UserResponse(
        id=user.id,
        phone=user.phone,
        full_name=user.full_name,
        email=user.email,
        role=user.role.value if isinstance(user.role, UserRole) else str(user.role),
        is_active=user.is_active,
        monthly_quota=float(user.monthly_quota) if user.monthly_quota is not None else None,
    )


@router.get("/users", response_model=List[UserResponse])
async def list_users_admin(
    role: Optional[UserRole] = Query(None, description="فیلتر نقش کاربر"),
    is_active: Optional[bool] = Query(None, description="فیلتر وضعیت فعال بودن"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN])),
):
    service = UserService(db)
    return await service.get_all_users(role=role, is_active=is_active)


@router.patch("/users/{user_id}", response_model=UserResponse)
async def update_user_admin(
    user_id: uuid.UUID,
    payload: UserUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN])),
):
    service = UserService(db)
    return await service.update_user_role_and_status(user_id, payload, current_user=current_user)
