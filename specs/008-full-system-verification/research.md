# Research: Full-System End-to-End Verification & Stabilization

**Feature**: `008-full-system-verification`
**Status**: Resolved
**Date**: 2026-11-20

---

## 1. End-to-End Multi-Module Verification Strategy

### Decision
Structure full-system verification into a 3-layer pyramid:
1. **Automated Unit & Integration Suites**: Run backend pytest (`tests/`) and frontend vitest/typecheck to establish zero code regressions.
2. **Browser Subagent / Automated Smoke Run**: Run headless browser verification covering the 9 CRM modules (Dashboard, Leads, Customers, Pipeline, Calendar, Campaigns, Automations, Reporting, Trash) checking for console errors, unhandled rejections, and network 500s.
3. **Interactive Validation Checklist**: Provide a human/operator-executable checklist with measurable pass/fail criteria for each primary user journey.

### Rationale
- Fast automated checks catch syntax and contract regressions instantly.
- Browser-level smoke tests catch visual rendering issues, portal context bugs, and real network interaction bugs (such as CORS or cookie expiration).

---

## 2. Deal Mutation and Pipeline Remediation Alignment

### Decision
Verify that the `DealResponse` serialization fix (from spec 007) and the Radix Direction fix (from spec 011) are tested under realistic multi-user scenarios on `/pipeline`.

### Rationale
- Deal mutation is the single most critical user journey in the CRM. Validating it end-to-end within the full-system audit proves that revenue flows operate reliably.
