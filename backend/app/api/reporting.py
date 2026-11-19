from typing import Any, Dict, List
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, require_role
from app.core.database import get_db
from app.models.user import User, UserRole
from app.services.reporting_service import ReportingService

router = APIRouter(prefix="/reporting", tags=["Reporting & Analytics"])


def get_reporting_service(db: AsyncSession = Depends(get_db)) -> ReportingService:
    return ReportingService(db)


@router.get("/kpi", response_model=Dict[str, Any])
async def get_kpi_dashboard(
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    service: ReportingService = Depends(get_reporting_service),
):
    return await service.get_manager_kpis()


@router.get("/agent-performance", response_model=List[Dict[str, Any]])
async def get_agent_performance_leaderboard(
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    service: ReportingService = Depends(get_reporting_service),
):
    return await service.get_agent_leaderboard()
