from typing import Generic, List, TypeVar

from pydantic import BaseModel, Field

from app.utils.normalize import IRANIAN_PHONE_PATTERN, normalize_phone

T = TypeVar("T")


def normalize_phone_validator(v: str | None) -> str | None:
    """One canonicalizer for every phone entry path (audit TECH-03).

    Accepts mobile ("09XXXXXXXXX") or landlines (8 digits with optional province code).
    CSV import already canonicalizes via utils/normalize — API paths now agree.
    None passes through so Optional update schemas can skip the field.
    """
    if v is None:
        return v
    canonical = normalize_phone(v)
    if not canonical:
        raise ValueError("شماره تلفن معتبر نیست. نمونه درست: ۰۹۱۲۳۴۵۶۷۸۹ یا ۰۲۱۸۸۸۸۸۸۸۸")
    return canonical


class PaginatedResponse(BaseModel, Generic[T]):
    items: List[T] = Field(..., description="فهرست آیتم‌های صفحه جاری")
    total: int = Field(..., description="مجموع کل آیتم‌ها")
    page: int = Field(..., description="شماره صفحه فعلی (شروع از ۱)")
    page_size: int = Field(..., description="تعداد آیتم‌ها در هر صفحه")
    total_pages: int = Field(..., description="مجموع کل صفحات")


class MessageResponse(BaseModel):
    message: str
    detail: str | None = None
