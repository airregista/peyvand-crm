# Quickstart & Verification Guide: Audit Remediation, System Hardening & Optimization

**Feature**: `003-audit-fixes-and-hardening`  
**Date**: 2026-11-19  

---

## 1. Prerequisites

- Python 3.11+ / Conda environment `ai_bootcamp`
- Node.js 18+ and npm
- Docker & Docker Compose (for PostgreSQL 16 & Redis 7)

---

## 2. Environment Startup

1. **Start Infrastructure Services**:
   ```bash
   docker compose up -d
   ```
   Ensures PostgreSQL on `:5432` and Redis on `:6379`.

2. **Verify Backend Database & Migrations**:
   ```bash
   cd backend
   alembic upgrade head
   python -m app.initial_data
   ```

---

## 3. End-to-End Verification Scenarios

### Scenario A: Verify Token Separation & Security Gate
```bash
pytest backend/tests/test_auth_refresh.py -v
```
**Expected Outcome**:
- Access token rejected when used on `/api/v1/auth/refresh`.
- Refresh token rejected when used as Bearer token on `/api/v1/customers`.

---

### Scenario B: Verify Lead Conversion Deal Placement
1. Request OTP and verify as sales manager.
2. Create a lead via `POST /api/v1/leads`.
3. Convert lead with `create_deal: true` via `POST /api/v1/leads/{id}/convert`.
4. Fetch pipeline board `GET /api/v1/deals/board`.
**Expected Outcome**:
- The deal exists inside the first column (`stages[0]`) of the active board.

---

### Scenario C: Verify CSV Export in Frontend
1. Open http://localhost:3000/customers.
2. Click "خروجی اکسل (CSV)".
**Expected Outcome**:
- Browser prompts to save `peyvand_customers.csv` without throwing 401 Unauthorized errors.

---

### Scenario D: Verify Frontend Static Code Quality (Lint)
```bash
npm --prefix frontend run lint
```
**Expected Outcome**:
- ESLint checks pass with exit code 0.

---

### Scenario E: Verify Fast Bulk CSV Import & Duplicate Skip
1. Upload a CSV with 500 contacts via `POST /api/v1/customers/import`.
**Expected Outcome**:
- Request responds in `< 1000ms`.
- Existing duplicate numbers are preserved unchanged and reported under `errors` with row index.

---

### Scenario F: Verify Campaign Launch & Queue Fallback
1. Create a draft campaign via `POST /api/v1/campaigns`.
2. Launch the campaign via `POST /api/v1/campaigns/{id}/launch` with Redis running → responds with status `"sending"`.
3. If Redis queue is stopped or unreachable → responds with HTTP 503 and retains status `"draft"`.
