import uuid
from datetime import datetime
from typing import Any, Dict, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator, AliasChoices

from app.models.lead import LeadPriority, LeadStatus
from app.schemas.auth import UserResponse
from app.schemas.common import normalize_phone_validator


class LeadBase(BaseModel):
    full_name: str = Field(..., max_length=150, description="نام و نام خانوادگی سرنخ")
    phone: str = Field(..., max_length=20, description="شماره تلفن همراه")
    email: Optional[str] = Field(None, max_length=255, description="پست الکترونیکی")
    company_name: Optional[str] = Field(None, max_length=150, description="نام شرکت یا کسب‌وکار")
    source: str = Field("وب‌سایت", max_length=100, description="منبع جذب سرنخ")
    status: LeadStatus = Field(default=LeadStatus.NEW, description="وضعیت سرنخ")
    priority: LeadPriority = Field(default=LeadPriority.MEDIUM, description="اولویت سرنخ")
    notes: Optional[str] = Field(None, description="یادداشت‌های تکمیلی")
    custom_fields: Dict[str, Any] = Field(default_factory=dict, description="فیلدهای سفارشی")

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        return normalize_phone_validator(v)


class LeadCreate(LeadBase):
    assigned_to_id: Optional[uuid.UUID] = Field(None, description="کارشناس مسئول (خالی = تخصیص چرخشی خودکار)")


class LeadUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    company_name: Optional[str] = None
    source: Optional[str] = None
    status: Optional[LeadStatus] = None
    priority: Optional[LeadPriority] = None
    assigned_to_id: Optional[uuid.UUID] = None
    lost_reason: Optional[str] = None
    notes: Optional[str] = None
    custom_fields: Optional[Dict[str, Any]] = None

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        return normalize_phone_validator(v)


class LeadRejectRequest(BaseModel):
    lost_reason: str = Field(..., min_length=1, max_length=255, description="دلیل رد یا از دست رفتن سرنخ")
    notes: Optional[str] = Field(None, description="یادداشت‌های تکمیلی")


class LeadConvertResponse(BaseModel):
    customer: Dict[str, Any] = Field(default_factory=dict, description="مشخصات مشتری ایجاد شده")
    customer_id: Optional[str] = Field(None, description="شناسه مشتری ایجاد شده")
    deal: Optional[Dict[str, Any]] = Field(None, description="مشخصات معامله متصل")
    assigned_to_name: Optional[str] = Field(None, description="نام مسئول تخصیص‌یافته")
    status: Optional[str] = Field(None, description="وضعیت عملیات")
    message: str = Field("سرنخ با موفقیت به مشتری تبدیل شد.", description="پیام موفقیت")


class LeadConvertRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    create_deal: bool = Field(False, description="آیا معامله نیز همزمان ایجاد شود؟")
    deal_title: Optional[str] = Field(None, description="عنوان معامله اولیه")
    deal_amount: Optional[float] = Field(
        0,
        validation_alias=AliasChoices("deal_amount", "deal_value"),
        description="ارزش تقریبی معامله (تومان)",
    )
    pipeline_id: Optional[uuid.UUID] = Field(None, description="شناسه پایپ‌لاین فروش")


class LeadResponse(LeadBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    assigned_to_id: Optional[uuid.UUID] = None
    assigned_to_name: Optional[str] = None
    converted_customer_id: Optional[uuid.UUID] = None
    lost_reason: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    assigned_to: Optional[UserResponse] = None
