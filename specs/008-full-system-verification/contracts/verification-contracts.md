# Contract: System Verification Test Suites

**Spec Reference**: `specs/008-full-system-verification/spec.md`

---

## 1. Automated Health Check Endpoint

- **Endpoint**: `GET /api/v1/health`
- **Response** (HTTP 200 OK):
  ```json
  {
    "status": "healthy",
    "database": "connected",
    "redis": "connected",
    "version": "1.0.0"
  }
  ```

---

## 2. Test Execution Contract

### Backend Verification Suite
```bash
cd backend
python -m pytest tests/ -q --maxfail=1
```
- **Target**: 100% tests passing, zero unhandled 500 exceptions, zero DB leaks.

### Frontend Verification Suite
```bash
cd frontend
npm run typecheck
npm run lint
npm test
```
- **Target**: 0 errors, 0 warnings.
