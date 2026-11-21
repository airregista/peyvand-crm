# Quickstart & Verification Guide: 005-remediate-review-findings

**Feature**: `005-remediate-review-findings`
**Status**: Ready
**Date**: 2026-11-20

---

## 1. Automated Verification Gates

```bash
cd backend
# 1. Lead automation fault isolation test
python -m pytest tests/test_leads.py -k "test_create_lead_automation_error_does_not_fail_lead" -q

# 2. Customer CSV company linkage test
python -m pytest tests/test_csv_import.py -k "test_customer_csv_creates_and_links_company" -q

# 3. 5MB upload bound test
python -m pytest tests/test_csv_import.py -k "test_oversized_csv_aborts_early" -q

# 4. KPI cache invalidation test
python -m pytest tests/test_deals.py -k "test_deal_won_invalidates_kpi_cache" -q
```

---

## 2. Validation Scenarios

1. **Lead Creation with Faulty Automation**:
   - Register an invalid automation rule, then submit a new lead.
   - *Expected*: Lead created successfully with HTTP 201; server logs error without failing the request.
2. **Import Customers with New Companies**:
   - Import a CSV with 5 customer rows referencing "شرکت داده‌پردازی آسمان".
   - *Expected*: Exactly 1 company record created; all 5 customers linked to that company.
3. **Upload 6MB File**:
   - Upload a 6MB CSV file.
   - *Expected*: HTTP 413 error returned immediately without memory spike.
