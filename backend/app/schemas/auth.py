import uuid
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator
import re

from app.models.user import UserRole
from app.schemas.common import PaginatedResponse


def validate_iranian_phone(v: str) -> str:
    cleaned = re.sub(r"\s+", "", v)
    if cleaned.startswith("+98"):
        cleaned = "0" + cleaned[3:]
    elif cleaned.startswith("0098"):
        cleaned = "0" + cleaned[4:]
    if not re.match(r"^09\d{9}$", cleaned):
        raise ValueError("شماره تلفن همراه باید با ۰۹ شروع شده و ۱۱ رقم باشد (مثال: ۰۹۱۲۳۴۵۶۷۸۹)")
    return cleaned


class OtpRequest(BaseModel):
    phone: str = Field(..., description="شماره تلفن همراه")

    @field_validator("phone")
    @classmethod
    def clean_phone(cls, v: str) -> str:
        return validate_iranian_phone(v)


class OtpVerifyRequest(BaseModel):
    phone: str = Field(..., description="شماره تلفن همراه")
    code: str = Field(..., min_length=5, max_length=5, description="کد ۵ رقمی")
    full_name: str | None = Field(None, description="نام و نام خانوادگی برای ثبت‌نام اولیه")

    @field_validator("phone")
    @classmethod
    def clean_phone(cls, v: str) -> str:
        return validate_iranian_phone(v)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    phone: str
    full_name: str
    email: str | None = None
    role: str
    is_active: bool
    monthly_quota: Optional[float] = Field(None, ge=0, le=1_000_000_000_000, description="سهمیه ماهانه فروش به تومان")


class TokenResponse(BaseModel):
    # plan 024: tokens no longer travel in the body — they ride HttpOnly cookies.
    user: UserResponse


class TokenRefreshResponse(BaseModel):
    # plan 024: access token rides the cookie; body is a minimal ack only.
    ok: bool = True
    expires_in_minutes: int = 60


class UserApprovalRequest(BaseModel):
    is_active: bool = True
    role: Optional[UserRole] = None


class UserCreateRequest(BaseModel):
    phone: str = Field(..., description="شماره تلفن همراه")
    full_name: str = Field(..., min_length=1, max_length=100, description="نام و نام خانوادگی")
    role: UserRole = Field(default=UserRole.SALES_AGENT, description="نقش کاربر")
    email: Optional[str] = Field(None, max_length=255, description="پست الکترونیکی")
    monthly_quota: Optional[float] = Field(None, ge=0, le=1_000_000_000_000, description="سهمیه ماهانه فروش به تومان")

    @field_validator("phone")
    @classmethod
    def clean_phone(cls, v: str) -> str:
        return validate_iranian_phone(v)

    @field_validator("full_name")
    @classmethod
    def strip_full_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("نام و نام خانوادگی الزامی است")
        return cleaned

    @field_validator("email")
    @classmethod
    def empty_email_to_none(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None


class UserStatusCounts(BaseModel):
    active: int
    pending: int


class PaginatedUsersResponse(PaginatedResponse[UserResponse]):
    counts: UserStatusCounts


class UserUpdateRequest(BaseModel):
    role: Optional[UserRole] = Field(None, description="نقش جدید کاربر")
    is_active: Optional[bool] = Field(None, description="وضعیت فعال/غیرفعال بودن حساب")
    monthly_quota: Optional[float] = Field(None, gt=0, le=1_000_000_000_000, description="سهمیه ماهانه فروش به تومان")
