from datetime import datetime, timezone
import json
import logging
from typing import Any, List, Optional
import uuid
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.system_setting import SystemSetting

logger = logging.getLogger(__name__)

SETTINGS_CACHE_TTL = 300
DEFAULT_QUOTA_AMOUNT = 50000000.0


class SystemSettingService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def _get_cached_setting(self, key: str) -> Optional[dict]:
        try:
            from app.core.redis import get_redis

            redis = await get_redis()
            raw = await redis.get(f"system_settings:{key}")
            return json.loads(raw) if raw else None
        except Exception:
            logger.warning("system_settings cache read failed for %s", key, exc_info=True)
            return None

    async def _set_cached_setting(self, key: str, data: dict) -> None:
        try:
            from app.core.redis import get_redis

            redis = await get_redis()
            await redis.set(f"system_settings:{key}", json.dumps(data, default=str), ex=SETTINGS_CACHE_TTL)
        except Exception:
            logger.warning("system_settings cache write failed for %s", key, exc_info=True)

    async def _invalidate_cached_setting(self, key: str) -> None:
        try:
            from app.core.redis import get_redis

            redis = await get_redis()
            await redis.delete(f"system_settings:{key}")
        except Exception:
            logger.warning("system_settings cache delete failed for %s", key, exc_info=True)

    async def get_all_settings(self) -> List[SystemSetting]:
        result = await self.db.execute(select(SystemSetting).order_by(SystemSetting.key))
        return list(result.scalars().all())

    async def get_setting(self, key: str) -> Optional[SystemSetting]:
        result = await self.db.execute(select(SystemSetting).where(SystemSetting.key == key))
        return result.scalar_one_or_none()

    async def get_default_monthly_quota(self) -> float:
        cached = await self._get_cached_setting("default_monthly_quota")
        if cached is not None and isinstance(cached, dict):
            return float(cached.get("amount", DEFAULT_QUOTA_AMOUNT))

        setting = await self.get_setting("default_monthly_quota")
        if setting and isinstance(setting.value, dict):
            amount = float(setting.value.get("amount", DEFAULT_QUOTA_AMOUNT))
            await self._set_cached_setting("default_monthly_quota", setting.value)
            return amount

        return DEFAULT_QUOTA_AMOUNT

    async def update_setting(
        self,
        key: str,
        value: Any,
        description: Optional[str] = None,
        updated_by_id: Optional[uuid.UUID] = None,
    ) -> SystemSetting:
        setting = await self.get_setting(key)
        if not setting:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="تنظیمات سیستمی مورد نظر یافت نشد",
            )

        setting.value = value
        if description is not None:
            setting.description = description
        if updated_by_id is not None:
            setting.updated_by_id = updated_by_id

        await self.db.commit()
        await self.db.refresh(setting)

        await self._invalidate_cached_setting(key)

        # Publish live event to reporting:events
        try:
            from app.services.reporting_service import publish_reporting_event
            await publish_reporting_event(scope="settings")
        except Exception:
            logger.warning("Failed to publish reporting event on setting update", exc_info=True)

        return setting
