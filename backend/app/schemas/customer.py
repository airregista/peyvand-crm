import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator
import re


def clean_phone_number(v: str) -> str:
    cleaned = re.sub(r"\s+", "", v)
    if cleaned.startswith("+98"):
        cleaned = "0" + cleaned[3:]
    elif cleaned.startswith("0098"):
        cleaned = "0" + cleaned[4:]
    return cleaned


# --- Company Schemas ---
class CompanyBase(BaseModel):
    name: str = Field(..., max_length=150, description="نام شرکت یا سازمان")
    industry: Optional[str] = Field(None, max_length=100, description="صنعت / حوزه فعالیت")
    phone: Optional[str] = Field(None, max_length=20, description="تلفن ثابت یا همراه شرکت")
    website: Optional[str] = Field(None, max_length=255, description="آدرس وب‌سایت")
    address: Optional[str] = Field(None, description="آدرس پستی")


class CompanyCreate(CompanyBase):
    pass


class CompanyUpdate(BaseModel):
    name: Optional[str] = None
    industry: Optional[str] = None
    phone: Optional[str] = None
    website: Optional[str] = None
    address: Optional[str] = None


class CompanyResponse(CompanyBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    owner_id: uuid.UUID
    created_at: datetime
    updated_at: datetime


# --- Customer Schemas ---
class CustomerBase(BaseModel):
    name: str = Field(..., max_length=150, description="نام و نام خانوادگی مخاطب")
    phone: str = Field(..., max_length=20, description="شماره تلفن همراه")
    email: Optional[str] = Field(None, max_length=255, description="پست الکترونیکی")
    role_title: Optional[str] = Field(None, max_length=100, description="سمت یا عنوان شغلی")
    company_id: Optional[uuid.UUID] = Field(None, description="شناسه شرکت وابسته")
    source: str = Field("مستقیم (Direct)", description="منبع آشنایی")
    tags: List[str] = Field(default_factory=list, description="برچسب‌ها")
    custom_fields: Dict[str, Any] = Field(default_factory=dict, description="فیلدهای سفارشی")

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: str) -> str:
        cleaned = clean_phone_number(v)
        if len(cleaned) < 8:
            raise ValueError("شماره تلفن نامعتبر است.")
        return cleaned


class CustomerCreate(CustomerBase):
    owner_id: Optional[uuid.UUID] = None


class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    role_title: Optional[str] = None
    company_id: Optional[uuid.UUID] = None
    source: Optional[str] = None
    owner_id: Optional[uuid.UUID] = None
    tags: Optional[List[str]] = None
    custom_fields: Optional[Dict[str, Any]] = None

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        return clean_phone_number(v)


class CustomerTimelineCreate(BaseModel):
    type: str = Field("note", description="نوع تعامل (note, call, sms, stage)")
    title: str = Field(..., max_length=200, description="عنوان فعالیت")
    detail: str = Field(..., description="شرح کامل رویداد")


class CustomerTimelineResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    customer_id: uuid.UUID
    type: str
    title: str
    detail: str
    author_id: Optional[uuid.UUID]
    created_at: datetime


class CustomerBriefResponse(BaseModel):
    # Board payload contract (FR-023): name only — no timeline/company graph
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    company_name: str | None = None


class CustomerResponse(CustomerBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    owner_id: uuid.UUID
    created_at: datetime
    updated_at: datetime
    company: Optional[CompanyResponse] = None
    interactions: List[CustomerTimelineResponse] = []
