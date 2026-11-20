# Data Model & UI Entities: Comprehensive UI/UX Consistency & Polish

**Feature Branch**: `006-ui-consistency-and-polish` | **Date**: 2026-11-20

## 1. Deal Presentation & Lifecycle State Entity

### DealStatusPresentation
Defines the visual appearance and interaction rules for a deal's current status inside `deal-sheet.tsx` and pipeline cards.

| Field | Type | Description | Values / Example |
|---|---|---|---|
| `status` | `DealStatus` | Deal status enum | `"open"` \| `"won"` \| `"lost"` |
| `labelPersian` | `string` | Localized Persian title | `"در جریان"` \| `"موفق"` \| `"باخت"` |
| `badgeVariant` | `string` | Semantic color tokens | `"blue"` \| `"emerald"` \| `"rose"` |
| `isTerminal` | `boolean` | Whether state is closed | `true` for won/lost, `false` for open |
| `allowedActions` | `string[]` | Permitted transitions | For agent: `[]` if terminal; for admin: `["reopen"]` |

### State Transitions

```mermaid
stateDiagram-v2
    [*] --> Open: Deal Created
    Open --> Won: Mark Won (Any Agent)
    Open --> Lost: Mark Lost (Requires reason)
    Won --> Open: Reopen Deal (Admin / Sales Manager Only)
    Lost --> Open: Reopen Deal (Admin / Sales Manager Only)
```

---

## 2. Phone & Communication Validation Models

### PhoneValidationResult
Returned by `validateIranianPhone(input: string)`:

```typescript
export interface PhoneValidationResult {
  isValid: boolean;
  type: "mobile" | "landline" | "invalid";
  normalized: string; // Clean 11-digit string starting with 0
  error?: string; // Persian error message if invalid
}
```

### Validation Rules
- **Length**: Exactly 11 characters after normalization.
- **Mobile Prefix**: `09` followed by 9 digits (`^09\d{9}$`).
- **Landline Prefix**: `0` + province code (1 to 8) followed by 8 digits (`^0[1-8]\d{9}$`).
- **SMS Gateway Compatibility**: If `type === "landline"`, the CRM marks the contact as ineligible for direct SMS campaigns and prompts for an alternate mobile number.

### EmailValidationResult
Returned by `validateEmail(input: string)`:

```typescript
export interface EmailValidationResult {
  isValid: boolean;
  normalized: string; // Trimmed, lowercased
  error?: string; // "فرمت ایمیل نامعتبر است"
}
```

---

## 3. Localization & Numeral Normalization Model

### PersianNumeralHelper
Utility model for parsing and formatting numeric inputs:

```typescript
export interface CurrencyInputState {
  raw: string; // Input string as typed by user (Persian or English digits)
  numericValue: number; // Sanitized standard JavaScript number (0 if empty/invalid)
  formattedPersianText: string; // e.g. "معادل: ۱۸۵,۰۰۰,۰۰۰ تومان"
}
```

---

## 4. Toast Notification Message Model

### ToastPayload
State structure consumed by `useToast()` and `<Toaster />`:

```typescript
export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: "default" | "success" | "destructive";
  duration?: number; // Defaults to 4000ms
}
```

---

## 5. Shamsi Calendar Date Selection Model

### ShamsiDateSelection
Payload for the calendar task scheduling popover:

```typescript
export interface ShamsiDateValue {
  year: number; // e.g. 1403
  month: number; // 1 to 12 (Farvardin to Esfand)
  day: number; // 1 to 31
  isoUtcString: string; // Standard ISO-8601 UTC string sent to backend API
}
```
