import uuid
from typing import Callable, Sequence
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from redis.asyncio import Redis

from app.core.database import get_db
from app.core.redis import get_redis
from app.core.security import decode_token
from app.core.token_denylist import is_revoked
from app.models.user import User, UserRole
from app.services.otp_service import OtpService

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/otp/verify", auto_error=False)

# SSE streaming endpoints allowed to authenticate via ?token= query parameter (FR-008, T029)
SSE_STREAMING_PATHS = {
    "/api/v1/ai/chat/stream",
    "/api/v1/campaigns/stream",
    "/api/v1/reporting/stream",
}


async def get_auth_token(
    request: Request,
    token: str | None = Depends(oauth2_scheme),
) -> str | None:
    """Token source resolution: Authorization Bearer first (API/script clients),
    then HttpOnly access cookie (browser sessions).
    Query parameter ?token= is strictly restricted to SSE streaming routes (FR-008, T029).
    """
    if token:
        return token
    cookie_token = request.cookies.get("peyvand_access")
    if cookie_token:
        return cookie_token
    query_token = request.query_params.get("token")
    if query_token:
        path = request.url.path.rstrip("/")
        if path in SSE_STREAMING_PATHS or path.endswith("/stream"):
            return query_token
    return None


async def get_otp_service(redis: Redis = Depends(get_redis)) -> OtpService:
    return OtpService(redis)


async def get_current_user(
    token: str | None = Depends(get_auth_token),
    db: AsyncSession = Depends(get_db),
    redis: Redis = Depends(get_redis),
) -> User:
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="توکن دسترسی ارسال نشده است.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_token(token)
    if payload.get("type") != "access":
        # Data-Model §1.1 invariant: refresh (or wrong-type) tokens must never authenticate resource requests
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="توکن نامعتبر یا منقضی است.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if await is_revoked(redis, payload):
        # plan 026: logout revokes the jti — a stolen token dies here
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="توکن نامعتبر یا منقضی است.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user_id_str: str | None = payload.get("sub")
    if not user_id_str:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="شناسه کاربر در توکن یافت نشد.",
        )

    try:
        user_id = uuid.UUID(user_id_str)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="فرمت شناسه کاربر نامعتبر است.",
        )

    result = await db.execute(
        select(User).where(User.id == user_id, User.deleted_at.is_(None))
    )
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="کاربر مورد نظر یافت نشد یا حذف شده است.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="حساب کاربری شما غیرفعال یا در انتظار تایید مدیر سیستم است.",
        )

    return user


def require_role(allowed_roles: Sequence[str | UserRole]) -> Callable:
    normalized_roles = [
        r.value if isinstance(r, UserRole) else str(r) for r in allowed_roles
    ]

    async def role_checker(current_user: User = Depends(get_current_user)) -> User:
        user_role_str = (
            current_user.role.value
            if isinstance(current_user.role, UserRole)
            else str(current_user.role)
        )
        if user_role_str not in normalized_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="شما مجوز دسترسی به این منبع یا عملیات را ندارید.",
            )
        return current_user

    return role_checker


def check_record_access(current_user: User, record_owner_id: uuid.UUID) -> bool:
    user_role_str = (
        current_user.role.value
        if isinstance(current_user.role, UserRole)
        else str(current_user.role)
    )
    if user_role_str in ["admin", "sales_manager"]:
        return True

    if current_user.id != record_owner_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="دسترسی غیرمجاز: کارشناسان فروش فقط به داده‌های اختصاص داده شده به خود دسترسی دارند.",
        )
    return True


require_admin = require_role([UserRole.ADMIN])
require_manager = require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])

