import csv
from datetime import datetime
import io
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_role
from app.core.database import get_db
from app.models.user import User, UserRole
from app.services.reporting_service import ReportingService

router = APIRouter(prefix="/reporting", tags=["Reporting & Analytics"])


def get_reporting_service(db: AsyncSession = Depends(get_db)) -> ReportingService:
    return ReportingService(db)


@router.get("/kpi", response_model=Dict[str, Any])
async def get_kpi_dashboard(
    from_date: Optional[datetime] = Query(None, description="ابتدای بازه زمانی"),
    to_date: Optional[datetime] = Query(None, description="انتهای بازه زمانی"),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    service: ReportingService = Depends(get_reporting_service),
):
    return await service.get_manager_kpis(from_date=from_date, to_date=to_date)


@router.get("/agent-performance", response_model=List[Dict[str, Any]])
async def get_agent_performance_leaderboard(
    from_date: Optional[datetime] = Query(None, description="ابتدای بازه زمانی"),
    to_date: Optional[datetime] = Query(None, description="انتهای بازه زمانی"),
    hide_zero_activity: bool = Query(False, description="عدم نمایش کارشناسان بدون فعالیت"),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    service: ReportingService = Depends(get_reporting_service),
):
    return await service.get_agent_leaderboard(
        from_date=from_date, to_date=to_date, hide_zero_activity=hide_zero_activity
    )


@router.get("/export")
async def export_agent_performance_csv(
    from_date: Optional[datetime] = Query(None, description="ابتدای بازه زمانی"),
    to_date: Optional[datetime] = Query(None, description="انتهای بازه زمانی"),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    service: ReportingService = Depends(get_reporting_service),
):
    leaderboard = await service.get_agent_leaderboard(
        from_date=from_date, to_date=to_date, hide_zero_activity=False
    )
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "نام کارشناس",
        "شماره تماس",
        "مبلغ فروش قطعی (تومان)",
        "تعداد معامله برنده",
        "نرخ برد (درصد)",
        "تعداد فعالیت‌های انجام‌شده",
    ])
    for item in leaderboard:
        writer.writerow([
            item.get("full_name", ""),
            item.get("phone", ""),
            item.get("won_revenue", 0.0),
            item.get("won_deals_count", 0),
            item.get("win_rate_percentage", 0.0),
            item.get("completed_activities_count", 0),
        ])

    csv_data = output.getvalue().encode("utf-8-sig")
    return Response(
        content=csv_data,
        media_type="text/csv; charset=utf-8-sig",
        headers={
            "Content-Disposition": 'attachment; filename="peyvand_performance_report.csv"',
        },
    )
