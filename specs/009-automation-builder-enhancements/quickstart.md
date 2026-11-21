# Quickstart & Verification Guide: 009-automation-builder-enhancements

**Feature**: `009-automation-builder-enhancements`
**Status**: Ready
**Date**: 2026-11-20 (US5 scenarios added: 2026-11-21)

---

## 1. Automated Quality Gates

```bash
# 1. Backend tests for automation triggers and execution engine
cd backend
python -m pytest tests/test_automations_triggers.py tests/test_automation_events.py tests/test_automation_trigger_names.py -q

# 2. Frontend typecheck
cd ../frontend
npm run typecheck
```

---

## 2. Browser Smoke Verification Scenarios

1. **View Details & Visual Canvas**:
   - Navigate to `http://localhost:3000/automations`.
   - Click "مشاهده جزئیات" on any automation card.
   - *Expected*: `AutomationDetailSheet` slides open from the right. The top displays the native visual node pipeline (`[محرک رویداد] ──> [بررسی شرط] ──> [اقدام ۱] ──> [اقدام ۲]`).
2. **Edit Automation Rule**:
   - In the detail drawer, click "ویرایش قانون" (or from card actions).
   - Change rule title to `اتوماسیون آزمایشی ویرایش شده`.
   - Click a variable chip `{نام}` to append it to the message template.
   - Click "ذخیره تغییرات".
   - *Expected*: Toast appears ("تغییرات قانون اتومیشن ذخیره شد"), modal closes, card displays updated title and template text.
3. **Duplicate Rule**:
   - Click "کپی / تکثیر" on a card.
   - *Expected*: Creation modal opens pre-filled with source settings and title appended with `" (کپی)"`. Clicking save adds the clone to the list.
4. **Trigger & Action Execution**:
   - Create a lead or advance a deal matching an active automation condition.
   - Verify that the execution counter increments and secondary actions execute without crashing the primary action.
5. **Detail Sheet Visual Polish (US5)**:
   - Create a rule with a long Persian title (50+ characters, e.g. `قانون خوش‌آمدگویی سرنخ‌های دریافتی از کمپین تابستان`).
   - Click "مشاهده جزئیات" on its card.
   - *Expected*:
     - Full title visible in the card AND the sheet header (wraps onto multiple lines; no `...`).
     - Exactly ONE close (X) control in the sheet header area.
     - All badges inside canvas cards sit on the same baseline as their labels (no ragged rows).
     - Trigger badge shows «ایجاد سرنخ جدید» with `on_lead_created` as small secondary LTR text; action badge shows «ارسال خودکار پیامک» with `send_sms` as small secondary text.
     - Persian primary label rule holds for ALL 6 triggers and ALL 4 action types.

---

## 3. Automated Tests Mapping

- `backend/tests/test_automations_triggers.py` — operator matrix, RBAC guard, template fallbacks, author_name property.
- `frontend/src/components/automations/__tests__/automation-components.test.tsx` — canvas trigger/condition/action rendering, Persian labels, sheet portal rendering.
