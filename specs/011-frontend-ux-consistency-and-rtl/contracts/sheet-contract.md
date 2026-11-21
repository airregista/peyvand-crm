# Contract: Sheet Primitive Component (`frontend/src/components/ui/sheet.tsx`)

**Spec Reference**: FR-008, FR-009, Plan 030

---

## 1. Exports

The `frontend/src/components/ui/sheet.tsx` module MUST export:
- `Sheet` (`DialogPrimitive.Root`)
- `SheetTrigger` (`DialogPrimitive.Trigger`)
- `SheetClose` (`DialogPrimitive.Close`)
- `SheetPortal` (`DialogPrimitive.Portal`)
- `SheetOverlay`
- `SheetContent`
- `SheetHeader`
- `SheetFooter`
- `SheetTitle`
- `SheetDescription`

## 2. Component API & Props

### `Sheet`
- Type: `React.FC<DialogPrimitive.DialogProps>`
- Standard usage: `<Sheet open={isOpen} onOpenChange={onOpenChange}>...</Sheet>`

### `SheetOverlay`
- Type: `React.ForwardRefExoticComponent<React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>>`
- Default classes: `"fixed inset-0 z-50 bg-background/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"`

### `SheetContent`
- Type: `React.ForwardRefExoticComponent<SheetContentProps>`
- Props:
  - `side?: "top" | "bottom" | "left" | "right"` (default: `"right"`)
  - `className?: string`
  - `children?: React.ReactNode`
- Visual behavior:
  - When `side="right"`: Slide-in from right (`data-[state=open]:slide-in-from-right`), fixed to right boundary, height 100%, max width responsive (`w-full sm:max-w-lg` or caller specified).
  - Contains an accessible `<SheetClose>` with Lucide `X` icon button in the corner unless explicitly suppressed.

### `SheetHeader` / `SheetFooter`
- Type: `React.HTMLAttributes<HTMLDivElement>`
- Layout: Structured flex headers/footers with appropriate gap and typography tokens.

### `SheetTitle`
- Type: `React.ForwardRefExoticComponent<React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>>`
- Ensures screen reader accessibility (WCAG AA).

---

## 3. Migration Integration Contracts

### `DealDetailSheet` (`frontend/src/components/deals/deal-sheet.tsx`)
```tsx
interface DealDetailSheetProps {
  deal: Deal | null;
  stages: PipelineStage[];
  onClose: () => void;
  onUpdated: () => void;
  onTriggerLostModal: (deal: Deal) => void;
}

export function DealDetailSheet({ deal, stages, onClose, onUpdated, onTriggerLostModal }: DealDetailSheetProps) {
  return (
    <Sheet open={Boolean(deal)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="right" className="w-full max-w-lg p-0 flex flex-col font-vazirmatn">
        <SheetHeader className="p-6 border-b border-border">
          <SheetTitle className="text-lg font-bold">{deal?.title}</SheetTitle>
        </SheetHeader>
        {/* Deal Content */}
      </SheetContent>
    </Sheet>
  );
}
```

### `CustomerProfileSheet` (`frontend/src/components/customers/customer-profile-sheet.tsx`)
```tsx
interface CustomerProfileSheetProps {
  customer: Customer | null;
  onClose: () => void;
  onUpdated: () => void;
}

export function CustomerProfileSheet({ customer, onClose, onUpdated }: CustomerProfileSheetProps) {
  return (
    <Sheet open={Boolean(customer)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="right" className="w-full max-w-xl p-0 flex flex-col font-vazirmatn">
        <SheetHeader className="p-6 border-b border-border">
          <SheetTitle className="text-lg font-bold">{customer?.name}</SheetTitle>
        </SheetHeader>
        {/* Customer Content */}
      </SheetContent>
    </Sheet>
  );
}
```
