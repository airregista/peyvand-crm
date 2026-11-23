import uuid
from typing import List, Optional
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User, UserRole
from app.schemas.auth import UserResponse, UserUpdateRequest


class UserService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_all_users(
        self,
        role: Optional[UserRole] = None,
        is_active: Optional[bool] = None,
    ) -> List[UserResponse]:
        query = select(User).where(User.deleted_at.is_(None)).order_by(User.created_at.desc())
        if role is not None:
            query = query.where(User.role == role)
        if is_active is not None:
            query = query.where(User.is_active == is_active)

        result = await self.db.execute(query)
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

    async def update_user_role_and_status(
        self,
        user_id: uuid.UUID,
        payload: UserUpdateRequest,
        current_user: User,
    ) -> UserResponse:
        # Prevent self-deactivation or self-role-demotion by current admin
        if current_user.id == user_id:
            if payload.is_active is False or (payload.role is not None and payload.role != current_user.role):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="امکان غیرفعال‌سازی یا تغییر نقش حساب کاربری خودتان وجود ندارد",
                )

        result = await self.db.execute(
            select(User).where(User.id == user_id, User.deleted_at.is_(None))
        )
        user = result.scalar_one_or_none()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="کاربر مورد نظر یافت نشد.",
            )

        if payload.role is not None:
            user.role = payload.role
        if payload.is_active is not None:
            user.is_active = payload.is_active
        if payload.monthly_quota is not None:
            user.monthly_quota = payload.monthly_quota

        await self.db.commit()
        await self.db.refresh(user)

        return UserResponse(
            id=user.id,
            phone=user.phone,
            full_name=user.full_name,
            email=user.email,
            role=user.role.value if isinstance(user.role, UserRole) else str(user.role),
            is_active=user.is_active,
            monthly_quota=float(user.monthly_quota) if user.monthly_quota is not None else None,
        )
