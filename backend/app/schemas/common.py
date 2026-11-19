from typing import Generic, List, TypeVar
from pydantic import BaseModel, Field

T = TypeVar("T")


class PaginatedResponse(BaseModel, Generic[T]):
    items: List[T] = Field(..., description="فهرست آیتم‌های صفحه جاری")
    total: int = Field(..., description="مجموع کل آیتم‌ها")
    page: int = Field(..., description="شماره صفحه فعلی (شروع از ۱)")
    page_size: int = Field(..., description="تعداد آیتم‌ها در هر صفحه")
    total_pages: int = Field(..., description="مجموع کل صفحات")


class MessageResponse(BaseModel):
    message: str
    detail: str | None = None
