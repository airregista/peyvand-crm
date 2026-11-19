import logging
import uuid
from typing import Any, Dict, List
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.automation import AutomationRule

logger = logging.getLogger(__name__)

# Exact strings fired by services (lead_service.py:188, deal_service.py:222/268/310).
# Frontend automation builder must use these values; schema validates against them.
AUTOMATION_EVENTS = [
    "on_lead_created",
    "on_deal_created",
    "on_deal_stage_changed",
    "on_customer_created",
    "on_activity_created",
    "on_activity_completed",
]


class AutomationEngine:
    MAX_DEPTH = 3

    def __init__(self, db: AsyncSession):
        self.db = db

    async def execute_event(
        self, event_trigger: str, entity_data: Dict[str, Any], depth: int = 1
    ) -> List[Dict[str, Any]]:
        if depth > self.MAX_DEPTH:
            logger.warning("Automation Safeguard: recursion depth %s exceeded max %s. Aborting.", depth, self.MAX_DEPTH)
            return []

        # Find active rules matching this trigger
        res = await self.db.execute(
            select(AutomationRule).where(
                AutomationRule.event_trigger == event_trigger,
                AutomationRule.is_active == True,
                AutomationRule.deleted_at.is_(None),
            )
        )
        rules = res.scalars().all()
        results = []

        for rule in rules:
            # Check conditions
            if self._matches_conditions(rule.conditions, entity_data):
                action_results = await self._run_actions(rule.actions, entity_data)
                rule.execution_count += 1
                results.append({"rule_id": str(rule.id), "name": rule.name, "actions": action_results})

        # No rule matched = nothing dirty (execution_count only bumps per match)
        # → skip the commit round-trip
        if results:
            await self.db.commit()
        return results

    def _matches_conditions(self, conditions: Dict[str, Any], entity_data: Dict[str, Any]) -> bool:
        if not conditions:
            return True

        field = conditions.get("field")
        expected_val = conditions.get("value")
        op = conditions.get("op", "==")

        if not field:
            return True

        actual_val = entity_data.get(field)
        if op == "==":
            return str(actual_val) == str(expected_val)
        elif op == "!=":
            return str(actual_val) != str(expected_val)
        return True

    async def _run_actions(self, actions: List[Dict[str, Any]], entity_data: Dict[str, Any]) -> List[str]:
        executed = []
        # Shared pool: fetched once, never closed here (close_arq_pool runs on shutdown)
        try:
            from app.core.arq_pool import get_arq_pool

            arq_redis = await get_arq_pool()
        except Exception:
            # Error boundary: one failed dispatch never breaks the triggering request
            logger.exception("Automation: ARQ pool unavailable")
            return executed
        for action in actions:
            action_type = action.get("type", "send_sms")
            try:
                if action_type == "send_sms":
                    await arq_redis.enqueue_job(
                        "send_sms_task",
                        str(entity_data.get("phone", "")),
                        str(action.get("message", "")),
                    )
                elif action_type == "send_email":
                    await arq_redis.enqueue_job(
                        "send_email_task",
                        str(entity_data.get("email", "")),
                        str(action.get("subject", "")),
                        str(action.get("message", "")),
                    )
                else:
                    # Action types not implemented yet must not be reported as executed
                    logger.warning("Automation: unsupported action type skipped: %s", action_type)
                if action_type in ("send_sms", "send_email"):
                    executed.append(action_type)
            except Exception:
                # Error boundary: one failed dispatch never breaks the triggering request
                logger.exception("Automation: ARQ dispatch failed for %s", action_type)
        return executed
