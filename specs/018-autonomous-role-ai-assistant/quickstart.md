# Quickstart & Verification Guide: Autonomous Role-Aware AI Assistant

**Branch**: `018-autonomous-role-ai-assistant` | **Feature Directory**: `specs/018-autonomous-role-ai-assistant`

## 1. Prerequisites
- Docker containers `peyvand_postgres` (port 5432) and `peyvand_redis` (port 6379) running.
- Backend Python virtual environment (`ai_bootcamp` at `C:\Users\user\miniconda3\envs\ai_bootcamp\python.exe`).
- Node.js dependencies installed in `frontend/`.
- Valid `GEMINI_API_KEY` present in `.env` / `backend/.env`.

---

## 2. Database Migration Setup
Apply the new Alembic migration to create `ai_chat_sessions` and `ai_chat_messages`:
```powershell
Set-Location backend
& "C:\Users\user\miniconda3\envs\ai_bootcamp\python.exe" -m alembic upgrade head
```

---

## 3. Automated Verification Tests

### 3.1 Backend Test Suite (Pytest)
Run the AI assistant test suite from `backend/`:
```powershell
Set-Location backend
$env:PYTHONIOENCODING="utf-8"
& "C:\Users\user\miniconda3\envs\ai_bootcamp\python.exe" -m pytest tests/test_ai_agent.py -v
```

**Key Test Scenarios**:
1. `test_query_activities_creates_no_new_records`: Sends "تسک های این ماه من رو نشون بده" and asserts that 0 new tasks are added to the DB, returning `TASK_LIST_CARD`.
2. `test_sales_agent_cannot_access_manager_kpis`: Authenticates as `sales_agent`, queries company financials, asserts `won_revenue is None` and returns `ACCESS_RESTRICTED_CARD`.
3. `test_sales_manager_can_access_manager_kpis`: Authenticates as `sales_manager`, queries company financials, asserts numeric won_revenue.
4. `test_human_in_the_loop_staging`: Sending a task creation request stages the action without DB insert until `/confirm-action` is called.
5. `test_session_crud_and_messages`: Tests `/api/v1/ai/sessions` CRUD endpoints and persistence.

### 3.2 Frontend Typecheck & Lint
```powershell
Set-Location frontend
npm run typecheck
npm run lint
```

---

## 4. End-to-End Live Verification Scenarios

### Scenario A: Zero Keyword Routing (User Query)
1. Open CRM dashboard at `http://localhost:3000` and open the AI Assistant Drawer.
2. Send prompt: `"تسک های این ماه من رو نشون بده"`.
3. **Verify**:
   - The assistant does NOT create any task in the database.
   - The assistant returns a `TASK_LIST_CARD` listing existing scheduled activities.
   - The reasoning accordion ("فرآیند استدلال و تصمیم‌گیری") can be expanded to show the agent's thought process.

### Scenario B: Human-in-the-Loop Task Creation
1. Send prompt: `"یک جلسه با شرکت آریا برای فردا ساعت ۱۴ ثبت کن"`.
2. **Verify**:
   - The assistant does NOT commit immediately to the database.
   - A `TASK_ACTION_CARD` is displayed with details and a "تایید و ثبت" button.
   - Clicking "تایید و ثبت" executes the confirmation endpoint, commits the activity, and updates the card state to confirmed.

### Scenario C: Multi-Session Continuity
1. In the chat drawer, click `+ گفتگوی جدید`.
2. Send: `"سرنخ‌های با اولویت بالا را نشان بده"`.
3. Switch back to the previous session in the session history selector.
4. **Verify**: Previous messages, widgets, and reasoning traces are restored with 100% fidelity.
