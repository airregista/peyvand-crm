import uuid
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.lead import Lead, LeadPriority, LeadStatus
from app.models.user import User, UserRole


# -------------------------------------------------------------------------
# Schemas for Lead Tool Arguments
# -------------------------------------------------------------------------

class SearchLeadsInput(BaseModel):
    query_str: str = Field(default="", description="عبارت جستجو برای نام، شماره تماس یا نام شرکت سرنخ")
    status_filter: Optional[str] = Field(
        default=None,
        description="فیلتر وضعیت: 'NEW', 'IN_PROGRESS', 'CONTACTED', 'CONVERTED', 'REJECTED'",
    )


class StageLeadConvertInput(BaseModel):
    lead_id: str = Field(..., description="شناسه سرنخ برای تبدیل به مشتری و معامله")
    deal_title: Optional[str] = Field(default=None, description="عنوان معامله اولیه حاصل از تبدیل")
    deal_value: Optional[float] = Field(default=0.0, description="ارزش تخمینی معامله جدید (تومان)")


class StageCreateLeadInput(BaseModel):
    full_name: str = Field(..., description="نام و نام خانوادگی سرنخ")
    phone: str = Field(..., description="شماره تماس معتبر سرنخ")
    company_name: Optional[str] = Field(default=None, description="نام شرکت یا سازمان سرنخ")
    source: Optional[str] = Field(default="دستیار هوش مصنوعی", description="منبع سرنخ")
    priority: Optional[str] = Field(default="MEDIUM", description="اولویت: 'LOW', 'MEDIUM', 'HIGH'")


CreateLeadInput = StageCreateLeadInput


class GetUnassignedLeadsInput(BaseModel):
    limit: int = Field(default=10, description="حداکثر تعداد سرنخ‌های بدون مسئول")


# -------------------------------------------------------------------------
# Tool Handlers
# -------------------------------------------------------------------------

async def search_leads(
    query_str: str = "",
    status_filter: Optional[str] = None,
    db: Optional[AsyncSession] = None,
    current_user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    Search leads by name, phone, or company with Row-Level Security.
    """
    if db is None or current_user is None:
        return {"leads": []}

    query = select(Lead).where(Lead.deleted_at.is_(None))

    # Row-Level Security
    if current_user.role == UserRole.SALES_AGENT:
        query = query.where(Lead.assigned_to_id == current_user.id)

    q = (query_str or "").strip()
    if q:
        query = query.where(
            or_(
                Lead.full_name.ilike(f"%{q}%"),
                Lead.phone.ilike(f"%{q}%"),
                Lead.company_name.ilike(f"%{q}%"),
            )
        )

    if status_filter:
        try:
            st = LeadStatus(status_filter.lower())
            query = query.where(Lead.status == st)
        except Exception:
            pass

    query = query.order_by(Lead.created_at.desc()).limit(10)
    res = await db.execute(query)
    leads = res.scalars().all()

    items = []
    for l in leads:
        items.append({
            "id": str(l.id),
            "full_name": l.full_name,
            "phone": l.phone,
            "company_name": l.company_name or "",
            "source": l.source or "",
            "priority": l.priority.value.upper() if hasattr(l.priority, "value") else str(l.priority).upper(),
            "status": l.status.value.upper() if hasattr(l.status, "value") else str(l.status).upper(),
        })

    return {"leads": items}


async def stage_lead_convert(
    lead_id: str,
    deal_title: Optional[str] = None,
    deal_value: Optional[float] = 0.0,
    db: Optional[AsyncSession] = None,
    current_user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    Stage converting a lead to customer and deal for user confirmation.
    Returns TASK_ACTION_CARD payload without committing to DB.
    """
    if db is None or current_user is None:
        return {"error": "دسترسی به پایگاه داده موجود نیست."}

    try:
        lead_uuid = uuid.UUID(lead_id)
    except Exception:
        return {"error": "شناسه سرنخ نامعتبر است."}

    res = await db.execute(select(Lead).where(Lead.id == lead_uuid, Lead.deleted_at.is_(None)))
    lead = res.scalar_one_or_none()
    if not lead:
        return {"error": f"سرنخ با شناسه {lead_id} یافت نشد."}

    # Preemptive RLS check (T064)
    if current_user.role == UserRole.SALES_AGENT and lead.assigned_to_id != current_user.id:
        return {"error": "شما فقط مجاز به تبدیل سرنخ‌های اختصاص‌یافته به خودتان هستید."}

    if lead.status == LeadStatus.CONVERTED:
        return {"error": f"سرنخ «{lead.full_name}» قبلاً به مشتری تبدیل شده است."}

    resolved_title = deal_title or f"معامله تبدیل سرنخ {lead.full_name}"

    staged_params = {
        "lead_id": str(lead.id),
        "create_deal": True,
        "deal_title": resolved_title,
        "deal_value": float(deal_value or 0),
    }

    return {
        "action_type": "CONVERT_LEAD",
        "title": f"تبدیل سرنخ «{lead.full_name}» به مشتری و معامله",
        "staged_params": staged_params,
        "status": "pending_confirmation",
    }


async def stage_create_lead(
    full_name: str,
    phone: str,
    company_name: Optional[str] = None,
    source: Optional[str] = "دستیار هوش مصنوعی",
    priority: Optional[str] = "MEDIUM",
    db: Optional[AsyncSession] = None,
    current_user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    Stage creating a new lead for user confirmation (Human-in-the-Loop, T061).
    Returns a TASK_ACTION_CARD payload without writing or committing to database.
    """
    if not full_name or not full_name.strip():
        return {"error": "نام و نام خانوادگی سرنخ الزامی است."}
    if not phone or not phone.strip():
        return {"error": "شماره تماس سرنخ الزامی است."}

    from app.utils.normalize import normalize_phone
    canonical_phone = normalize_phone(phone)
    if not canonical_phone:
        return {"error": "شماره تماس سرنخ معتبر نیست. نمونه درست: ۰۹۱۲۳۴۵۶۷۸۹ یا ۰۲۱۸۸۸۸۸۸۸۸"}

    if db is not None:
        existing_res = await db.execute(
            select(Lead).where(Lead.phone == canonical_phone, Lead.deleted_at.is_(None))
        )
        existing_lead = existing_res.scalar_one_or_none()
        if existing_lead:
            return {"error": f"سرنخ دیگری با شماره تماس {canonical_phone} در سیستم فعال است (نام: {existing_lead.full_name})."}

    clean_pri = (priority or "MEDIUM").upper().strip()
    if clean_pri not in ["LOW", "MEDIUM", "HIGH"]:
        clean_pri = "MEDIUM"

    staged_params = {
        "full_name": full_name.strip(),
        "phone": canonical_phone,
        "company_name": company_name.strip() if company_name else None,
        "source": source or "دستیار هوش مصنوعی",
        "priority": clean_pri,
    }

    return {
        "action_type": "CREATE_LEAD",
        "title": f"ثبت سرنخ جدید: {full_name.strip()}",
        "staged_params": staged_params,
        "action_payload": staged_params,
        "status": "pending_confirmation",
    }


# Backwards compatibility alias
create_lead = stage_create_lead


async def get_unassigned_leads(
    limit: int = 10,
    db: Optional[AsyncSession] = None,
    current_user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    Managerial tool: Returns leads without assigned sales representatives.
    """
    if db is None or current_user is None:
        return {"leads": []}

    if current_user.role not in (UserRole.ADMIN, UserRole.SALES_MANAGER):
        return {
            "error": "دسترسی غیرمجاز: مشاهده سرنخ‌های تخصیص‌نیافته فقط برای مدیران مجاز است.",
            "access_restricted": True,
        }

    query = (
        select(Lead)
        .where(Lead.deleted_at.is_(None), Lead.assigned_to_id.is_(None))
        .order_by(Lead.created_at.desc())
        .limit(limit)
    )
    res = await db.execute(query)
    leads = res.scalars().all()

    return {
        "leads": [
            {
                "id": str(l.id),
                "full_name": l.full_name,
                "phone": l.phone,
                "company_name": l.company_name or "",
                "source": l.source or "",
                "status": l.status.value.upper() if hasattr(l.status, "value") else str(l.status).upper(),
            }
            for l in leads
        ]
    }
