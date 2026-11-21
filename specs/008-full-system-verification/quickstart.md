# Quickstart & Verification Guide: 008-full-system-verification

**Feature**: `008-full-system-verification`
**Status**: Ready
**Date**: 2026-11-20

---

## 1. Complete System Sanity Check

```bash
# 1. Check docker containers
docker compose ps
# Expected: peyvand_backend (Up), peyvand_redis (Up), peyvand_postgres (Up)

# 2. Run backend test suite
cd backend
python -m pytest tests/ -q

# 3. Run frontend verification suite
cd ../frontend
npm run typecheck
npm run lint
npm test
```

---

## 2. Multi-Module Browser Walkthrough (9 Modules)

1. **Dashboard (`/dashboard`)**:
   - Check KPIs: All numbers in Persian numerals; formatted Tomans.
   - Click theme toggle: Transitions smoothly between light and dark.
2. **Leads (`/leads`)**:
   - Create a new lead: Test phone normalization and email validation.
   - Filter by status and priority: Dropdown displays right-aligned text.
3. **Customers (`/customers`)**:
   - Switch between "اشخاص حقیقی" and "شرکت‌ها و سازمان‌ها" via Tabs.
   - Open a customer profile sheet: Test ESC dismissal and backdrop click.
4. **Pipeline (`/pipeline`)**:
   - Create a deal: Verify deal saves without 500 error and appears on board.
   - Drag card between stages: Verify card moves smoothly.
   - Mark a deal Won: Confetti toast and green badge.
   - Mark a deal Lost: Lost reason dialog and red badge.
5. **Calendar (`/calendar`)**:
   - Add a task: Use Shamsi date popover picker.
   - Toggle task completion checkbox.
6. **Campaigns (`/campaigns`)**:
   - Verify campaign status lifecycle (Draft, Scheduled, Running, Completed).
7. **Automations (`/automations`)**:
   - Click an automation card: Open detail sheet with visual node canvas.
   - Edit an automation rule with variable chips.
8. **Reporting (`/reporting`)**:
   - View revenue metrics and conversion charts.
9. **Trash (`/trash`)**:
   - Verify soft-deleted items display 30-day retention badge.
10. **AI Assistant**:
    - Open drawer: Quick prompts render Lucide icons.
    - Query assistant: Generative UI cards stream in Persian.
