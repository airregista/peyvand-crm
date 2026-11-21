# Data Model & Type Definitions: 011-frontend-ux-consistency-and-rtl

**Feature**: `011-frontend-ux-consistency-and-rtl`
**Status**: Ready
**Date**: 2026-11-20

This document defines the TypeScript models, component property contracts, label map structures, and constant definitions introduced or standardized by Wave 7.

---

## 1. Application Constants Model (`frontend/src/lib/constants.ts`)

```typescript
/**
 * Global system constants for frontend financial formatting,
 * security timeouts, and pagination thresholds.
 */
export const USD_TO_IRR_RATE: number = 65_000;
export const EUR_TO_IRR_RATE: number = 70_000;

export const OTP_RESEND_DELAY_SECONDS: number = 120;
export const OTP_CODE_LENGTH: number = 5;

export const DEFAULT_PAGE_SIZE: number = 12;
export const PIPELINE_CUSTOMERS_PAGE_SIZE: number = 50;
export const DASHBOARD_LEADS_PAGE_SIZE: number = 5;
```

---

## 2. Shared Label Maps & Enums (`frontend/src/lib/label-maps.ts`)

```typescript
export type LeadStatus = "new" | "contacted" | "qualified" | "converted" | "lost";
export type PriorityLevel = "urgent" | "high" | "medium" | "low";
export type UserRole = "admin" | "sales_manager" | "sales_agent";

export interface StatusConfig {
  label: string;
  variant: "default" | "secondary" | "accent" | "success" | "warning" | "destructive";
}

export interface PriorityConfig {
  label: string;
  color: string;
}

/**
 * Single source of truth for Lead Status display labels and badge styling.
 */
export const statusLabelMap: Record<LeadStatus, StatusConfig> = {
  new: { label: "جدید", variant: "accent" },
  contacted: { label: "تماس اولیه", variant: "secondary" },
  qualified: { label: "واجد شرایط", variant: "warning" },
  converted: { label: "تبدیل شده", variant: "success" },
  lost: { label: "رد شده", variant: "destructive" },
};

/**
 * Single source of truth for Priority display labels and color styles.
 */
export const priorityLabelMap: Record<PriorityLevel, PriorityConfig> = {
  urgent: { label: "فوری", color: "text-red-600 bg-red-500/10 border-red-500/20" },
  high: { label: "بالا", color: "text-amber-600 bg-amber-500/10 border-amber-500/20" },
  medium: { label: "متوسط", color: "text-blue-600 bg-blue-500/10 border-blue-500/20" },
  low: { label: "پایین", color: "text-slate-600 bg-slate-500/10 border-slate-500/20" },
};

/**
 * Single source of truth for Role localized Persian labels.
 */
export const roleLabelMap: Record<UserRole, string> = {
  admin: "مدیر سیستم",
  sales_manager: "مدیر فروش",
  sales_agent: "کارشناس فروش",
};
```

---

## 3. Shared Form Field Component Contracts

### 3.1 `PhoneField` (`frontend/src/components/shared/phone-field.tsx`)

```typescript
export interface PhoneFieldProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  id?: string;
  name?: string;
}
```

**Validation & State Transitions**:
- Digits typed/pasted: Automatically normalized using `normalizePhone(raw)` from `@/lib/validations`.
- On change: Strips non-digit chars, converts Persian/Arabic numerals to English ASCII numerals.
- On blur or validation: If `value.length > 0 && !validateIranianPhone(value)`, displays localized Persian error: `"شماره همراه باید ۱۱ رقم بوده و با ۰۹ شروع شود"`.
- Direction: Fixed `dir="ltr"` on the input for clean telephone typing, with Persian right-aligned label.

### 3.2 `EmailField` (`frontend/src/components/shared/email-field.tsx`)

```typescript
export interface EmailFieldProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  id?: string;
  name?: string;
}
```

**Validation & State Transitions**:
- On change: Direct update to `value`.
- On blur: If `value.trim().length > 0 && !validateEmail(value)`, displays localized Persian error: `"فرمت ایمیل نامعتبر است"`.
- Direction: Fixed `dir="ltr"` for email addresses.

### 3.3 `MoneyField` (`frontend/src/components/shared/money-field.tsx`)

```typescript
export interface MoneyFieldProps {
  value: number;
  onChange: (value: number) => void;
  label?: string;
  currencyLabel?: string; // Default: "تومان" or "ریال"
  error?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  id?: string;
}
```

**Formatting & Value Parsing**:
- Display Value: When `value > 0`, formatted via `toPersianDigits(value.toLocaleString("en-US"))`. When `0`, shows `""` or `"۰"`.
- User Input: Parses Persian/Arabic numerals to ASCII, strips commas/spaces, casts to number (`Number(rawDigits) || 0`), and calls `onChange(numericValue)`.

---

## 4. Sheet Primitive Contract (`frontend/src/components/ui/sheet.tsx`)

```typescript
import * as DialogPrimitive from "@radix-ui/react-dialog";

export interface SheetContentProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  side?: "top" | "bottom" | "left" | "right"; // Default: "right" for RTL CRM drawer
}

export interface SheetHeaderProps extends React.HTMLAttributes<HTMLDivElement> {}
export interface SheetFooterProps extends React.HTMLAttributes<HTMLDivElement> {}
export interface SheetTitleProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title> {}
export interface SheetDescriptionProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description> {}
```

**State Transitions & Interactions**:
- **Open**: Triggered via `open={boolean}` prop on `<Sheet open={isOpen} onOpenChange={setIsOpen}>`.
- **Keyboard Dismiss**: Pressing `Escape` triggers `onOpenChange(false)` automatically through `@radix-ui/react-dialog`.
- **Backdrop Dismiss**: Clicking the semi-transparent overlay outside `SheetContent` triggers `onOpenChange(false)`.
- **Focus Trap**: Traps keyboard tab focus inside the sheet while open; restores focus to trigger on close.

---

## 5. Shell User Contract (`frontend/src/components/layout/shell.tsx`)

```typescript
export interface ShellUser {
  id?: number | string;
  fullName?: string;
  phone?: string;
  role?: "admin" | "sales_manager" | "sales_agent" | string;
  email?: string;
}

export interface ShellProps {
  children: React.ReactNode;
  user?: ShellUser | null; // Nullable; NO hardcoded default fallback
  onLogout?: () => void;
  onOpenAiAssistant?: () => void;
}
```

**Rendering Guards**:
- When `user` is null/undefined: Displays neutral initial `"ک"` (کاربر) or loading skeleton; does **NOT** render `"مدیر سیستم"` or `"09121234567"`.
- When `user` is provided: Formats role via `roleLabelMap[user.role] ?? user.role`.
