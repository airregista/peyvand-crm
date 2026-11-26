import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.activity import Activity, ActivityType
from app.models.automation import AutomationLog, AutomationRule
from app.models.deal import Deal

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
                action_results = await self._run_actions(rule.actions, entity_data, rule_id=str(rule.id))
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

        if isinstance(conditions, list):
            return all(self._matches_conditions(c, entity_data) for c in conditions)

        field = conditions.get("field")
        expected_val = conditions.get("value")
        op = conditions.get("op", "==")

        if not field:
            return True

        actual_val = entity_data.get(field)

        def _to_float(v: Any) -> float | None:
            if v is None:
                return None
            try:
                return float(v)
            except (ValueError, TypeError):
                return None

        if op == "==":
            if actual_val is None and expected_val is None:
                return True
            if actual_val is None or expected_val is None:
                return False
            num_act = _to_float(actual_val)
            num_exp = _to_float(expected_val)
            if num_act is not None and num_exp is not None:
                return num_act == num_exp
            return str(actual_val).strip() == str(expected_val).strip()

        elif op == "!=":
            if actual_val is None and expected_val is None:
                return False
            if actual_val is None or expected_val is None:
                return True
            num_act = _to_float(actual_val)
            num_exp = _to_float(expected_val)
            if num_act is not None and num_exp is not None:
                return num_act != num_exp
            return str(actual_val).strip() != str(expected_val).strip()

        elif op == ">":
            num_act = _to_float(actual_val)
            num_exp = _to_float(expected_val)
            if num_act is not None and num_exp is not None:
                return num_act > num_exp
            return False

        elif op == "<":
            num_act = _to_float(actual_val)
            num_exp = _to_float(expected_val)
            if num_act is not None and num_exp is not None:
                return num_act < num_exp
            return False

        elif op == "contains":
            if actual_val is None or expected_val is None:
                return False
            exp_str = str(expected_val).strip().lower()
            if isinstance(actual_val, (list, tuple, set)):
                return any(exp_str in str(item).lower() for item in actual_val)
            return exp_str in str(actual_val).lower()

        return True

    def _render_template(self, template: str | None, entity_data: Dict[str, Any]) -> str:
        if not template or not isinstance(template, str):
            return ""
        name = entity_data.get("name") or entity_data.get("customer_name") or entity_data.get("title") or "مشتری گرامی"
        phone = entity_data.get("phone") or entity_data.get("mobile") or ""
        company = entity_data.get("company") or entity_data.get("company_name") or ""
        value = str(entity_data.get("value", ""))

        rendered = template
        replacements = {
            "{نام}": str(name),
            "{name}": str(name),
            "{شماره}": str(phone),
            "{تلفن}": str(phone),
            "{phone}": str(phone),
            "{شرکت}": str(company),
            "{company}": str(company),
            "{مبلغ}": str(value),
            "{value}": str(value),
        }
        for k, v in replacements.items():
            rendered = rendered.replace(k, v)
        return rendered

    async def _handle_change_stage(self, action: Dict[str, Any], entity_data: Dict[str, Any]) -> bool:
        if not self.db:
            return False
        stage_id_raw = action.get("stage_id") or action.get("target_stage_id")
        if not stage_id_raw:
            logger.warning("Automation change_stage: missing target stage_id")
            return False
        try:
            target_stage_id = uuid.UUID(str(stage_id_raw))
        except ValueError:
            logger.warning("Automation change_stage: invalid stage_id %s", stage_id_raw)
            return False

        deal_id_raw = entity_data.get("deal_id") or entity_data.get("id")
        if not deal_id_raw:
            logger.warning("Automation change_stage: no deal_id in entity_data")
            return False
        try:
            deal_id = uuid.UUID(str(deal_id_raw))
        except ValueError:
            logger.warning("Automation change_stage: invalid deal_id %s", deal_id_raw)
            return False

        res = await self.db.execute(
            select(Deal).where(Deal.id == deal_id, Deal.deleted_at.is_(None))
        )
        deal = res.scalar_one_or_none()
        if not deal:
            logger.warning("Automation change_stage: deal %s not found", deal_id)
            return False

        deal.stage_id = target_stage_id
        deal.last_activity_at = datetime.now(timezone.utc)
        return True

    async def _handle_create_task(self, action: Dict[str, Any], entity_data: Dict[str, Any]) -> bool:
        if not self.db:
            return False

        raw_title = action.get("title") or action.get("task_title") or "وظیفه خودکار پیگیری"
        title = self._render_template(str(raw_title), entity_data)[:200]

        act_type_str = str(action.get("activity_type") or action.get("type_name") or "task").lower()
        if act_type_str in ("call", "تماس"):
            act_type = ActivityType.CALL
        elif act_type_str in ("meeting", "جلسه"):
            act_type = ActivityType.MEETING
        elif act_type_str in ("note", "یادداشت"):
            act_type = ActivityType.NOTE
        else:
            act_type = ActivityType.TASK

        offset_days = 1
        raw_offset = action.get("offset_days") or action.get("due_days")
        if raw_offset is not None:
            try:
                offset_days = int(raw_offset)
            except (ValueError, TypeError):
                offset_days = 1
        due_date = datetime.now(timezone.utc) + timedelta(days=offset_days)

        assigned_to_id: uuid.UUID | None = None
        raw_user = action.get("assigned_to_id") or entity_data.get("assigned_to_id") or entity_data.get("owner_id")
        if raw_user:
            try:
                assigned_to_id = uuid.UUID(str(raw_user))
            except ValueError:
                assigned_to_id = None

        if not assigned_to_id:
            from app.models.user import User
            u_res = await self.db.execute(
                select(User.id).where(User.is_active == True, User.deleted_at.is_(None)).limit(1)
            )
            assigned_to_id = u_res.scalar_one_or_none()

        if not assigned_to_id:
            logger.warning("Automation create_task: no active user available for assignment")
            return False

        customer_id: uuid.UUID | None = None
        raw_cust = entity_data.get("customer_id")
        if not raw_cust and ("phone" in entity_data or entity_data.get("entity_type") == "customer"):
            raw_cust = entity_data.get("id")
        if raw_cust:
            try:
                customer_id = uuid.UUID(str(raw_cust))
            except ValueError:
                pass

        deal_id: uuid.UUID | None = None
        raw_deal = entity_data.get("deal_id")
        if not raw_deal and ("stage_id" in entity_data or "pipeline_id" in entity_data):
            raw_deal = entity_data.get("id")
        if raw_deal:
            try:
                deal_id = uuid.UUID(str(raw_deal))
            except ValueError:
                pass

        lead_id: uuid.UUID | None = None
        raw_lead = entity_data.get("lead_id")
        if not raw_lead and "lead_source" in entity_data:
            raw_lead = entity_data.get("id")
        if raw_lead:
            try:
                lead_id = uuid.UUID(str(raw_lead))
            except ValueError:
                pass

        raw_note = action.get("note") or action.get("description") or action.get("message")
        note = self._render_template(str(raw_note), entity_data) if raw_note else None

        activity = Activity(
            title=title,
            type=act_type,
            due_date=due_date,
            is_done=False,
            assigned_to_id=assigned_to_id,
            customer_id=customer_id,
            deal_id=deal_id,
            lead_id=lead_id,
            note=note,
        )
        self.db.add(activity)
        return True

    @staticmethod
    def _parse_uuid(raw: Any) -> uuid.UUID | None:
        if not raw:
            return None
        try:
            return uuid.UUID(str(raw))
        except (ValueError, TypeError):
            return None

    def _record_log(
        self,
        rule_id: str | None,
        entity_data: Dict[str, Any],
        action_type: str,
        status: str,
        reason: str | None = None,
    ) -> None:
        if self.db is None:
            return
        entity_raw = (
            entity_data.get("id")
            or entity_data.get("deal_id")
            or entity_data.get("lead_id")
            or entity_data.get("customer_id")
        )
        self.db.add(
            AutomationLog(
                rule_id=self._parse_uuid(rule_id),
                entity_id=self._parse_uuid(entity_raw),
                action_type=str(action_type)[:50],
                status=status,
                reason=str(reason)[:255] if reason else None,
            )
        )

    async def _run_actions(
        self, actions: List[Dict[str, Any]], entity_data: Dict[str, Any], rule_id: str | None = None
    ) -> List[str]:
        executed = []
        arq_redis = None

        for action in actions:
            action_type = action.get("action_type") or action.get("type", "send_sms")
            delay = int(action.get("delay_offset_seconds") or 0)
            try:
                if delay > 0:
                    if arq_redis is None:
                        try:
                            from app.core.arq_pool import get_arq_pool

                            arq_redis = await get_arq_pool()
                        except Exception:
                            logger.exception("Automation: ARQ pool unavailable for delayed action")
                            self._record_log(rule_id, entity_data, action_type, "failed", "صف پردازش در دسترس نیست")
                            continue
                    initial_stage_id = str(entity_data.get("stage_id")) if entity_data.get("stage_id") else None
                    # rule_id حمل می‌شود تا لغوها در تاریخچه اتومیشن قابل ردیابی باشند
                    await arq_redis.enqueue_job(
                        "execute_delayed_action_task",
                        action={**action, "rule_id": rule_id} if rule_id else action,
                        entity_data=entity_data,
                        initial_stage_id=initial_stage_id,
                        _defer_by=timedelta(seconds=delay),
                    )
                    executed.append(f"delayed_{action_type}")
                    continue

                if action_type == "change_stage":
                    ok = await self._handle_change_stage(action, entity_data)
                    if ok:
                        executed.append(action_type)
                        self._record_log(rule_id, entity_data, action_type, "executed")
                    else:
                        self._record_log(rule_id, entity_data, action_type, "failed", "تغییر مرحله انجام نشد")
                elif action_type == "create_task":
                    ok = await self._handle_create_task(action, entity_data)
                    if ok:
                        executed.append(action_type)
                        self._record_log(rule_id, entity_data, action_type, "executed")
                    else:
                        self._record_log(rule_id, entity_data, action_type, "failed", "ثبت وظیفه انجام نشد")
                elif action_type in ("send_sms", "send_email"):
                    if arq_redis is None:
                        try:
                            from app.core.arq_pool import get_arq_pool

                            arq_redis = await get_arq_pool()
                        except Exception:
                            logger.exception("Automation: ARQ pool unavailable")
                            self._record_log(rule_id, entity_data, action_type, "failed", "صف پردازش در دسترس نیست")
                            continue
                    if action_type == "send_sms":
                        msg = self._render_template(action.get("message", ""), entity_data)
                        await arq_redis.enqueue_job(
                            "send_sms_task",
                            str(entity_data.get("phone", "")),
                            str(msg),
                        )
                        executed.append(action_type)
                        self._record_log(rule_id, entity_data, action_type, "executed")
                    elif action_type == "send_email":
                        msg = self._render_template(action.get("message", ""), entity_data)
                        subject = self._render_template(action.get("subject", ""), entity_data)
                        await arq_redis.enqueue_job(
                            "send_email_task",
                            str(entity_data.get("email", "")),
                            str(subject),
                            str(msg),
                        )
                        executed.append(action_type)
                        self._record_log(rule_id, entity_data, action_type, "executed")
                else:
                    logger.warning("Automation: unsupported action type skipped: %s", action_type)
                    self._record_log(
                        rule_id, entity_data, action_type, "failed", f"نوع عملیات پشتیبانی نمی‌شود: {action_type}"
                    )
            except Exception as exc:
                logger.exception("Automation: action dispatch failed for %s", action_type)
                self._record_log(rule_id, entity_data, action_type, "failed", str(exc))

        return executed
