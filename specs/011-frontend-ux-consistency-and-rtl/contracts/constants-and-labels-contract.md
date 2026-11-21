# Contract: Constants and Label Maps

**Spec Reference**: FR-004, FR-005, Plan 028, Plan 031

---

## 1. Constants Module Contract (`frontend/src/lib/constants.ts`)

### Named Exports
```typescript
export const USD_TO_IRR_RATE: number;
export const EUR_TO_IRR_RATE: number;
export const OTP_RESEND_DELAY_SECONDS: number;
export const OTP_CODE_LENGTH: number;
export const DEFAULT_PAGE_SIZE: number;
export const PIPELINE_CUSTOMERS_PAGE_SIZE: number;
export const DASHBOARD_LEADS_PAGE_SIZE: number;
```

### Consumption Sites
- `frontend/src/lib/formatters.ts`: `formatMoney` consumes `USD_TO_IRR_RATE` and `EUR_TO_IRR_RATE`.
- `frontend/src/app/(auth)/login/page.tsx`: Uses `OTP_RESEND_DELAY_SECONDS` for timer initialization and resets.
- `frontend/src/lib/use-list-query.ts`: Uses `DEFAULT_PAGE_SIZE`.
- `frontend/src/app/(dashboard)/pipeline/page.tsx`: Uses `PIPELINE_CUSTOMERS_PAGE_SIZE`.
- `frontend/src/app/(dashboard)/dashboard/page.tsx`: Uses `DASHBOARD_LEADS_PAGE_SIZE`.

---

## 2. Label Maps Contract (`frontend/src/lib/label-maps.ts`)

### Named Exports
```typescript
export const statusLabelMap: Record<string, { label: string; variant: "default" | "secondary" | "accent" | "success" | "warning" | "destructive" }>;
export const priorityLabelMap: Record<string, { label: string; color: string }>;
export const roleLabelMap: Record<string, string>;
```

### Consumption Sites
- `frontend/src/app/(dashboard)/leads/page.tsx`: Imports `statusLabelMap` and `priorityLabelMap`.
- `frontend/src/app/(dashboard)/dashboard/page.tsx`: Imports `statusLabelMap` and `roleLabelMap`.
- `frontend/src/components/layout/shell.tsx`: Imports `roleLabelMap`.
