# Data Model & State Specifications: Frontend Cleanup & Architecture Normalization

**Feature**: `specs/017-frontend-codebase-cleanup` | **Date**: 2026-11-24

This document defines the data structures, component props, and entity models utilized across the refactored frontend components.

---

## 1. Segmented Distribution Models (`SegmentedMetricsBar`)

The unified distribution bar replaces separate ad-hoc models in `leads-metrics-bar.tsx` and `pipeline-metrics-bar.tsx`.

### `SegmentedSlice`
```typescript
export interface SegmentedSlice {
  /** Unique key identifier (e.g. status code "new", stage id "stage-1") */
  key: string;
  /** Localized Persian title displayed in tooltip and badge */
  label: string;
  /** Absolute count of entities belonging to this slice */
  count: number;
  /** Percentage of the total (0 to 100). Auto-calculated if omitted */
  percentage?: number;
  /** Semantic color token, e.g. "hsl(var(--primary))" or Tailwind color class */
  color: string;
  /** Optional secondary subtitle or monetary value (e.g. "۱۲,۵۰۰,۰۰۰ تومان") */
  formattedValue?: string;
}
```

### `SegmentedMetricsBarProps`
```typescript
export interface SegmentedMetricsBarProps {
  /** Primary title of the bar (e.g. "توزیع وضعیت سرنخ‌های جاری") */
  title: string;
  /** Subtitle explanation below the title */
  subtitle?: string;
  /** Lucide icon component rendered in the leading header badge */
  icon: React.ComponentType<{ className?: string }>;
  /** Total count of all aggregated entities */
  totalCount: number;
  /** Suffix for total count badge (e.g. "سرنخ", "معامله") */
  totalLabel?: string;
  /** Slices forming the segmented track */
  slices: SegmentedSlice[];
  /** Key of currently active/filtered slice */
  activeSliceKey?: string | null;
  /** Callback fired when a slice or badge is clicked to toggle filter */
  onSliceSelect?: (sliceKey: string) => void;
  /** Secondary breakdown summary chips displayed on the header right */
  summaryChips?: Array<{
    label: string;
    value: string | number;
    variant?: "default" | "secondary" | "outline" | "accent";
  }>;
  /** Additional container styling */
  className?: string;
}
```

---

## 2. Trash Management Entity Contract (`TrashItem`)

The `trash/page.tsx` view binds to the existing interface in `src/lib/types.ts`, eliminating `any` casting.

```typescript
export interface TrashItem {
  id: string;
  entity_type: "deal" | "customer" | "lead" | "company";
  title: string;
  deleted_at: string;
  deleted_by?: string | null;
  metadata?: {
    value?: number;
    phone?: string;
    email?: string;
    stage_name?: string;
    company_name?: string;
    [key: string]: any;
  };
}
```

### State Transitions (Trash Lifecycle)
```
[Active CRM Entity]
        │
        ▼ (Soft-delete via API)
  [Trash Item] ───────────────┬────────────────────────┐
        │                     │                        │
        ▼ (Manual Restore)    ▼ (Purge / Permanent)    ▼ (Automatic TTL 30 days)
[Restored to Active]     [Hard Deleted]          [Purged by DB worker]
```

---

## 3. Centralized Application Constants & Configuration

All environment fallbacks and magic numbers are consolidated in `src/lib/constants.ts`:

```typescript
// Environment & API
export const API_BASE_URL: string =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

// Authentication & Delays
export const OTP_CODE_LENGTH: number = 5;
export const OTP_RESEND_DELAY_SECONDS: number = 120;

// Pagination Sizes
export const DEFAULT_PAGE_SIZE: number = 12;
export const PIPELINE_CUSTOMERS_PAGE_SIZE: number = 50;
export const CAMPAIGN_LOGS_PAGE_SIZE: number = 50;
export const DASHBOARD_LEADS_PAGE_SIZE: number = 5;

// Currency Rates (Documented with reference timestamp)
export const USD_TO_IRR_RATE: number = 65000;
export const EUR_TO_IRR_RATE: number = 70000;
```

---

## 4. Role Option Generation Model

```typescript
export interface RoleOption {
  key: "admin" | "sales_manager" | "sales_agent";
  label: string;
}

/** Derived dynamically from roleLabelMap */
export function getRoleOptions(): RoleOption[] {
  return Object.entries(roleLabelMap).map(([key, label]) => ({
    key: key as RoleOption["key"],
    label,
  }));
}
```
