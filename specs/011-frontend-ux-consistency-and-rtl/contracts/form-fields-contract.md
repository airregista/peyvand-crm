# Contract: Shared Form Field Components

**Spec Reference**: FR-003, Plan 028

---

## 1. PhoneField Contract (`frontend/src/components/shared/phone-field.tsx`)

### Component Signature
```tsx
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

export function PhoneField(props: PhoneFieldProps): React.JSX.Element;
```

### Behavior Contract
1. **Rendering**:
   - Renders a labeled form block with Persian label (default: `"شماره تماس"`).
   - Input renders with `dir="ltr"` and `inputMode="tel"`.
   - Uses `components/ui/input.tsx` primitive.
2. **Event Handling**:
   - `onChange`: Receives event, extracts `e.target.value`, normalizes digits via `normalizePhone`, passes sanitized string to `props.onChange`.
   - `onPaste`: Prevents default, extracts pasted clipboard text, normalizes digits, and updates value.
3. **Error Reporting**:
   - Shows external `props.error` if supplied.
   - If user typed > 0 digits and `value.length !== 11 || !value.startsWith("09")`, renders inline error: `<p className="text-xs text-destructive">شماره باید ۱۱ رقم باشد و با ۰۹ شروع شود</p>`.

---

## 2. EmailField Contract (`frontend/src/components/shared/email-field.tsx`)

### Component Signature
```tsx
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

export function EmailField(props: EmailFieldProps): React.JSX.Element;
```

### Behavior Contract
1. **Rendering**:
   - Renders a labeled form block with Persian label (default: `"ایمیل"`).
   - Input renders with `dir="ltr"`, `type="email"`, and `inputMode="email"`.
   - Uses `components/ui/input.tsx` primitive.
2. **Event Handling**:
   - Updates `props.onChange(e.target.value)`.
3. **Error Reporting**:
   - If `props.error` is present, displays it.
   - If `value.trim().length > 0` and `!validateEmail(value)`, displays inline error: `<p className="text-xs text-destructive">فرمت ایمیل نامعتبر است</p>`.

---

## 3. MoneyField Contract (`frontend/src/components/shared/money-field.tsx`)

### Component Signature
```tsx
export interface MoneyFieldProps {
  value: number;
  onChange: (value: number) => void;
  label?: string;
  currencyLabel?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  id?: string;
}

export function MoneyField(props: MoneyFieldProps): React.JSX.Element;
```

### Behavior Contract
1. **Rendering**:
   - Renders a labeled form block with Persian label (default: `"مبلغ"`).
   - Displays currency badge/suffix (default: `"تومان"`).
   - Formats numeric value using `toPersianDigits(value.toLocaleString("en-US"))`.
   - Direction: `dir="ltr"` for numeric typing with RTL container.
2. **Event Handling**:
   - Converts Persian/Arabic digits from `e.target.value` via `parsePersianDigits`.
   - Strips non-digits, converts to integer/float (`Number(clean) || 0`), and dispatches to `props.onChange`.
