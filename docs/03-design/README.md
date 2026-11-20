# طراحی (Design)

اسناد طراحی فاز B در قالب spec-kit تحویل شدند:

| موضوع | سند واقعی |
|---|---|
| اسکیمای دیتابیس | `specs/002-system-hardening-and-completion/data-model.md` + `backend/alembic/versions/` |
| طراحی API | `specs/003-audit-fixes-and-hardening/contracts/api-spec.md` + `specs/001-crm-core/contracts/api-spec.md` |
| معماری فرانت | `specs/001-crm-core/plan.md` (§۴ Project Structure — فرانت) + `frontend/src/lib/api.ts` |
| احراز هویت/RBAC | `specs/001-crm-core/plan.md` §۵.۱ (RBAC Enforcement) + `backend/app/api/deps.py` |
| صف و jobها | `specs/001-crm-core/plan.md` §۵.۲ (Redis Queue Strategy) + `backend/app/workers/` |
| قابلیت‌های AI | `docs/01-requirements/proposed-features.md` + `backend/app/ai/` |

(اسناد اختصاصی این پوشه هرگز ساخته نشدند تا دو منبع حقیقت نداشته باشیم — پوشه فقط همین redirect را نگه می‌دارد.)
