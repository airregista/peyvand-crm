import uuid
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.activity import Activity
from app.models.customer import Customer
from app.models.deal import Deal, DealStatus
from app.models.user import User, UserRole


# -------------------------------------------------------------------------
# Schemas for Customer Tool Arguments
# -------------------------------------------------------------------------

class SearchCustomersInput(BaseModel):
    query_str: str = Field(..., description="نام، شماره تماس، ایمیل یا نام شرکت مشتری برای جستجو")


class GetCustomerDossierInput(BaseModel):
    customer_id: str = Field(..., description="شناسه مشتری برای مشاهده پرونده ۳۶۰ درجه")


# -------------------------------------------------------------------------
# Tool Handlers
# -------------------------------------------------------------------------

async def search_customers(
    query_str: str,
    db: Optional[AsyncSession] = None,
    current_user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    Search customers by name, phone, email, or company name with Row-Level Security.
    """
    if db is None or current_user is None:
        return {"customers": []}

    q = (query_str or "").strip()
    query = select(Customer).where(Customer.deleted_at.is_(None))

    if current_user.role == UserRole.SALES_AGENT:
        query = query.where(Customer.owner_id == current_user.id)

    if q:
        query = query.where(
            or_(
                Customer.name.ilike(f"%{q}%"),
                Customer.phone.ilike(f"%{q}%"),
                Customer.email.ilike(f"%{q}%"),
            )
        )

    query = query.order_by(Customer.created_at.desc()).limit(5)
    res = await db.execute(query)
    customers = res.scalars().all()

    items = []
    for c in customers:
        items.append({
            "id": str(c.id),
            "full_name": c.name,
            "name": c.name,
            "phone": c.phone,
            "email": c.email or "",
            "company_name": "",
        })

    # If exactly 1 customer found, also retrieve their dossier
    if len(customers) == 1:
        return await get_customer_dossier(str(customers[0].id), db=db, current_user=current_user)

    return {"customers": items}


async def get_customer_dossier(
    customer_id: str,
    db: Optional[AsyncSession] = None,
    current_user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    Retrieve 360-degree dossier for a customer (active deals, total value, and recent activities).
    """
    if db is None or current_user is None:
        return {"error": "دسترسی به پایگاه داده موجود نیست."}

    try:
        c_uuid = uuid.UUID(customer_id)
    except Exception:
        return {"error": "فرمت شناسه مشتری نامعتبر است."}

    res_c = await db.execute(select(Customer).where(Customer.id == c_uuid, Customer.deleted_at.is_(None)))
    customer = res_c.scalar_one_or_none()
    if not customer:
        return {"error": f"مشتری با شناسه {customer_id} یافت نشد."}

    if current_user.role == UserRole.SALES_AGENT and customer.owner_id != current_user.id:
        return {"error": "شما دسترسی لازم برای مشاهده پرونده این مشتری را ندارید."}

    # Total deal value & active count
    deal_res = await db.execute(
        select(Deal).where(Deal.customer_id == c_uuid, Deal.deleted_at.is_(None))
    )
    deals = deal_res.scalars().all()
    total_val = sum(float(d.value or 0) for d in deals)
    active_deals = [d for d in deals if d.status == DealStatus.OPEN]

    # Recent activities
    act_res = await db.execute(
        select(Activity)
        .where(Activity.customer_id == c_uuid, Activity.deleted_at.is_(None))
        .order_by(Activity.due_date.desc())
        .limit(5)
    )
    acts = act_res.scalars().all()
    recent_acts = [
        {
            "title": a.title,
            "type": a.type.value.upper() if hasattr(a.type, "value") else str(a.type).upper(),
            "date": a.due_date.isoformat() if a.due_date else "",
            "is_done": a.is_done,
        }
        for a in acts
    ]

    return {
        "customer_id": str(customer.id),
        "full_name": customer.name,
        "name": customer.name,
        "phone": customer.phone,
        "email": customer.email or "",
        "company_name": "",
        "total_deal_value": total_val,
        "active_deals_count": len(active_deals),
        "recent_activities": recent_acts,
    }
