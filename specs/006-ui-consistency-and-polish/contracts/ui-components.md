# Interface Contracts: UI Components & Primitives

**Feature Branch**: `006-ui-consistency-and-polish` | **Date**: 2026-11-20

## 1. Textarea Component (`@/components/ui/textarea.tsx`)

### Props Contract
Extends `React.TextareaHTMLAttributes<HTMLTextAreaElement>`.

```typescript
export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}
```

### Styling Contract
- Base Classes: `flex min-h-[80px] w-full rounded-xl border border-input bg-background px-3 py-2 text-sm font-vazirmatn ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50`
- Direction: Default `dir="rtl"` with right-aligned text.

---

## 2. Alert Dialog Component (`@/components/ui/alert-dialog.tsx`)

### Export Contract
Composes `@radix-ui/react-dialog` with role `alertdialog`:
- `AlertDialog`: Root state container.
- `AlertDialogTrigger`: Action activator button.
- `AlertDialogContent`: Animated backdrop overlay and modal box (`max-w-md rounded-2xl p-6`).
- `AlertDialogHeader`, `AlertDialogTitle`, `AlertDialogDescription`: Semantic typography tokens.
- `AlertDialogFooter`: Horizontal/RTL aligned action container.
- `AlertDialogAction`: Destructive confirmation button (`variant="destructive"`).
- `AlertDialogCancel`: Dismissal button (`variant="outline"`).

---

## 3. Toast Feedback Hook & Provider (`@/components/ui/toast.tsx`)

### API Contract

```typescript
export function useToast(): {
  toast: (options: {
    title: string;
    description?: string;
    variant?: "default" | "success" | "destructive";
    duration?: number;
  }) => void;
  dismiss: (id?: string) => void;
};
```

### Visual Placement
- Rendered in a fixed portal at `bottom-4 start-4 z-50 flex flex-col gap-2 max-w-sm w-full`.
- Features smooth fade/slide transitions and a Persian close button.

---

## 4. Shamsi Calendar Date Picker (`@/components/calendar/shamsi-date-picker.tsx`)

### Props Contract

```typescript
export interface ShamsiDatePickerProps {
  value?: Date | string | null;
  onChange: (date: Date) => void;
  label?: string;
  placeholder?: string;
  className?: string;
}
```

### Interaction Contract
- Clicking the trigger button opens a Radix Popover showing the current Shamsi month grid.
- Allows navigating to previous/next Shamsi months and clicking a day (1-31).
- Selection immediately invokes `onChange` with the corresponding JavaScript `Date` and closes the popover.
