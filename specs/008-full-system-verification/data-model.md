# Data Model & Verification Metrics: 008-full-system-verification

**Feature**: `008-full-system-verification`
**Status**: Ready
**Date**: 2026-11-20

---

## 1. Quality & Stability Metrics

```typescript
export interface ModuleVerificationStatus {
  module: "dashboard" | "leads" | "customers" | "pipeline" | "calendar" | "campaigns" | "automations" | "reporting" | "trash" | "ai_assistant";
  route: string;
  renderStatus: "pass" | "fail";
  crudStatus: "pass" | "fail" | "n/a";
  consoleErrorsCount: number;
  networkErrorsCount: number;
  persianFormatting: "pass" | "fail";
  mobileParity: "pass" | "fail";
}
```

---

## 2. 9-Module Verification Matrix

| Module | Route | Key Interaction | Gate |
|---|---|---|---|
| Dashboard | `/dashboard` | Metrics, Activity feed, Theme toggle | Zero errors, Persian currencies |
| Leads | `/leads` | Create lead, status filter, search | Persian phone validation |
| Customers | `/customers` | View list, toggle company tab, view sheet | Tabs work, phone/email format |
| Pipeline | `/pipeline` | Create deal, move stage, won/lost | No greenlet 500, RTL Selects |
| Calendar | `/calendar` | Add task, Shamsi date picker | Shamsi popover, real-time update |
| Campaigns | `/campaigns` | Create campaign, state machine | Dispatched without blocking |
| Automations | `/automations` | Rule detail sheet, edit, toggle | Flow canvas renders, no loops |
| Reporting | `/reporting` | Revenue chart, KPI conversion | Cached metrics, print lockup |
| Trash | `/trash` | Soft-deleted items, restore, purge | 30-day retention indicator |
| AI Assistant | Shell Drawer | Quick prompts, chat stream | Lucide icons, Generative UI |
