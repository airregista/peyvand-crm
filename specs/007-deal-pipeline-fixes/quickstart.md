# Quickstart & Verification Guide: 007-deal-pipeline-fixes

**Feature**: `007-deal-pipeline-fixes`
**Status**: Ready
**Date**: 2026-11-20

---

## 1. Automated Quality Gates

```bash
# 1. Backend tests (MUST pass all deal tests with 0 MissingGreenlet errors)
cd backend
python -m pytest tests/test_deals.py -q

# 2. Frontend typecheck
cd ../frontend
npm run typecheck
```

---

## 2. End-to-End Pipeline Smoke Test Scenarios

1. **Deal Creation**:
   - Open browser at `http://localhost:3000/pipeline`.
   - Click "معامله جدید" (New Deal).
   - Enter title: `توسعه سامانه پیوند`, Value: `۸۵,۰۰۰,۰۰۰`, select a customer.
   - Click "ثبت در پایپ‌لاین".
   - *Expected*: Modal closes immediately, success toast displays, new deal card appears in Stage 1 column. Zero console/network 500 errors.
2. **Deal Inline Update**:
   - Click the newly created deal card to open Deal Sheet.
   - Change title to `توسعه سامانه پیوند - فاز اول`, change value to `۱۲۰,۰۰۰,۰۰۰`.
   - Click "ذخیره تغییرات".
   - *Expected*: Sheet closes, success toast displays, card on Kanban board reflects new title and updated value.
3. **Mark as Won**:
   - Reopen Deal Sheet. Click "موفق (برنده)".
   - *Expected*: Status transitions to won, emerald badge displays, confetti toast appears, won metric increases.
4. **Mark as Lost**:
   - Open another active deal card. Click "باخت (از دست رفته)".
   - Select reason "قیمت بالا و عدم توافق مالی", enter notes.
   - Click "ثبت و بستن به عنوان باخت".
   - *Expected*: Loss reason is saved, red lost badge appears on card, and column statistics update.
