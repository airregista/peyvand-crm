import uuid
from typing import Optional
from fastapi import HTTPException, status
from sqlalchemy import case, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.activity import Activity
from app.models.automation import AutomationRule
from app.models.campaign import Campaign
from app.models.customer import Company, Customer
from app.models.deal import Deal
from app.models.lead import Lead
from app.models.user import User, UserRole
from app.schemas.auth import (
    PaginatedUsersResponse,
    UserCreateRequest,
    UserResponse,
    UserStatusCounts,
    UserUpdateRequest,
)
from app.services.pagination import paginate


def user_to_response(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        phone=user.phone,
        full_name=user.full_name,
        email=user.email,
        role=user.role.value if isinstance(user.role, UserRole) else str(user.role),
        is_active=user.is_active,
        monthly_quota=float(user.monthly_quota) if user.monthly_quota is not None else None,
    )


class UserService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_users(
        self,
        page: int = 1,
        page_size: int = 20,
        search: Optional[str] = None,
        role: Optional[UserRole] = None,
        is_active: Optional[bool] = None,
    ) -> PaginatedUsersResponse:
        query = select(User).where(User.deleted_at.is_(None)).order_by(User.created_at.desc())
        if search and search.strip():
            q = f"%{search.strip()}%"
            query = query.where(
                or_(
                    User.full_name.ilike(q),
                    User.phone.ilike(q),
                    User.email.ilike(q),
                )
            )
        if role is not None:
            query = query.where(User.role == role)
        if is_active is not None:
            query = query.where(User.is_active == is_active)

        paginated = await paginate(self.db, query, page, page_size, mapper=user_to_response)
        counts_res = await self.db.execute(
            select(
                func.count(case((User.is_active.is_(True), 1))),
                func.count(case((User.is_active.is_(False), 1))),
            ).where(User.deleted_at.is_(None))
        )
        active_cnt, pending_cnt = counts_res.one()
        return PaginatedUsersResponse(
            items=paginated.items,
            total=paginated.total,
            page=paginated.page,
            page_size=paginated.page_size,
            total_pages=paginated.total_pages,
            counts=UserStatusCounts(active=active_cnt or 0, pending=pending_cnt or 0),
        )

    async def create_user(self, payload: UserCreateRequest) -> UserResponse:
        dup_phone = await self.db.execute(select(User).where(User.phone == payload.phone))
        if dup_phone.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="این شماره موبایل قبلاً ثبت شده است",
            )

        if payload.email:
            dup_email = await self.db.execute(select(User).where(User.email == payload.email))
            if dup_email.scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="این ایمیل قبلاً ثبت شده است",
                )

        user = User(
            phone=payload.phone,
            full_name=payload.full_name,
            email=payload.email,
            role=payload.role,
            is_active=True,
            monthly_quota=payload.monthly_quota,
        )
        self.db.add(user)
        try:
            await self.db.commit()
        except IntegrityError as exc:
            await self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="این شماره موبایل یا ایمیل قبلاً ثبت شده است",
            ) from exc
        await self.db.refresh(user)
        return user_to_response(user)

    async def delete_user(self, user_id: uuid.UUID, current_user: User) -> dict:
        if current_user.id == user_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="امکان حذف حساب کاربری خودتان وجود ندارد",
            )

        res = await self.db.execute(
            select(User).where(User.id == user_id, User.deleted_at.is_(None))
        )
        user = res.scalar_one_or_none()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="کاربر یافت نشد",
            )

        deps = (
            (Lead, Lead.assigned_to_id, "سرنخ"),
            (Customer, Customer.owner_id, "مشتری"),
            (Company, Company.owner_id, "شرکت"),
            (Deal, Deal.owner_id, "معامله"),
            (Activity, Activity.assigned_to_id, "فعالیت"),
            (AutomationRule, AutomationRule.author_id, "قانون اتومیشن"),
            (Campaign, Campaign.author_id, "کمپین"),
        )
        counts_res = await self.db.execute(
            select(*(
                select(func.count(model.id)).where(col == user_id).scalar_subquery().label(label)
                for model, col, label in deps
            ))
        )
        counts = tuple(counts_res.one())
        parts = [f"{cnt} {label}" for (_, _, label), cnt in zip(deps, counts) if cnt and cnt > 0]
        if parts:
            summary = "، ".join(parts)
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"حذف کاربر ممکن نیست: این کاربر دارای {summary} است. ابتدا مالکیت را واگذار یا کاربر را غیرفعال کنید.",
            )

        try:
            await self.db.delete(user)
            await self.db.commit()
        except IntegrityError as exc:
            await self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="حذف کاربر ممکن نیست: این کاربر دارای سوابق وابسته در سامانه است. ابتدا مالکیت را واگذار یا کاربر را غیرفعال کنید.",
            ) from exc

        return {"message": "کاربر با موفقیت حذف شد"}

    async def approve_user(
        self,
        user_id: uuid.UUID,
        payload,
    ) -> UserResponse:
        res = await self.db.execute(
            select(User).where(User.id == user_id, User.deleted_at.is_(None))
        )
        user = res.scalar_one_or_none()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="کاربر یافت نشد",
            )

        user.is_active = payload.is_active
        if payload.is_active and payload.role is not None:
            try:
                user.role = UserRole(payload.role)
            except ValueError as exc:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"نقش نامعتبر است. نقش‌های مجاز: {[r.value for r in UserRole]}",
                ) from exc

        await self.db.commit()
        await self.db.refresh(user)
        return user_to_response(user)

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

        return user_to_response(user)
