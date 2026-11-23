# Component APIs & Standardization Contract

**Feature**: `specs/017-frontend-codebase-cleanup` | **Date**: 2026-11-24

This contract defines the component prop interfaces, behavioral contracts, and migration mapping for all refactored components.

---

## 1. Sheet Migration Contract (`Shell` & `AIAssistantDrawer`)

### `Shell` Mobile Navigation
- **Previous implementation**: Custom `<div className="fixed inset-0 z-40 bg-background/80...">` + `<aside className="fixed inset-y-0 start-0 z-50 w-72...">` with `translate-x-0 : translate-x-full`.
- **Target implementation**:
  ```tsx
  <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
    <SheetContent side="right" className="w-72 p-5 font-vazirmatn">
      <SheetHeader className="pb-4 border-b border-border">
        <SheetTitle className="flex items-center gap-2">
          <PeyvandLogo size="sm" variant="adaptive" />
          <span>پیوند CRM</span>
        </SheetTitle>
      </SheetHeader>
      <nav className="space-y-1 mt-4">
        {/* Navigation items */}
      </nav>
    </SheetContent>
  </Sheet>
  ```
- **Contract guarantees**:
  1. Closes on navigation link clicks via `onClick={() => setMobileMenuOpen(false)}`.
  2. Traps focus and locks body scroll when open.
  3. Closes on `Escape` key press.

### `AIAssistantDrawer`
- **Previous implementation**: Custom `<div className="fixed inset-0 z-50 flex justify-end...">` with `onClick={(e) => e.stopPropagation()}`.
- **Target implementation**:
  ```tsx
  <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent side="left" className="w-full sm:max-w-md p-0 font-vazirmatn flex flex-col">
      <SheetHeader className="p-4 border-b border-border flex flex-row items-center justify-between">
        <SheetTitle className="flex items-center gap-2 text-xs font-black">
          <PeyvandLogo size="sm" variant="adaptive" />
          <span>دستیار هوشمند پیوند</span>
        </SheetTitle>
      </SheetHeader>
      {/* Messages scroll viewport & input box */}
    </SheetContent>
  </Sheet>
  ```

---

## 2. Popover Standardization Contract (`ShamsiDatePicker` & `NotificationBell`)

### `ShamsiDatePicker`
- **Target structure**:
  ```tsx
  <Popover open={isOpen} onOpenChange={setIsOpen}>
    <PopoverTrigger asChild>
      <Button variant="outline" className="justify-between text-start font-normal">
        <span>{selectedLabel || placeholder}</span>
        <CalendarIcon className="h-4 w-4 text-muted-foreground" />
      </Button>
    </PopoverTrigger>
    <PopoverContent className="w-auto p-3 font-vazirmatn" align="start">
      {/* Jalali month grid */}
    </PopoverContent>
  </Popover>
  ```
- **Contract guarantees**:
  1. Zero `document.addEventListener("mousedown")` global window listeners.
  2. Automatic repositioning if opened near the screen bottom or left edge.

### `NotificationBell`
- **Target structure**:
  ```tsx
  <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <Button variant="ghost" size="icon" className="relative">
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && <span className="badge">{unreadCount}</span>}
      </Button>
    </PopoverTrigger>
    <PopoverContent className="w-80 sm:w-96 p-4 font-vazirmatn" align="end">
      {/* Unread task list & mark done actions */}
    </PopoverContent>
  </Popover>
  ```

---

## 3. Form Input Standardization Contract (`CompanyDialog` & `LoginPage`)

### `CompanyDialog` Phone Entry
- **Replacement**:
  ```tsx
  // Old:
  // <Input value={phone} onChange={...} placeholder="۰۲۱۸۸۹۹۰۰۱۱" ... />
  // New:
  <PhoneField
    value={phone}
    onChange={(val) => {
      setPhone(val);
      if (phoneError) setPhoneError(null);
    }}
    label="شماره تماس رسمی"
    error={phoneError}
    placeholder="۰۲۱۸۸۹۹۰۰۱۱"
    required
  />
  ```
- **Contract guarantees**:
  1. Iranian 11-digit landline (`01`-`08`) and mobile (`09`) validation.
  2. Immediate conversion of eastern numerals (`۰-۹`, `٠-٩`) to ASCII.
  3. Native RTL layout with LTR numeric alignment.

---

## 4. Dialog Naming Standardization Contract

- `src/components/analytics/edit-user-quota-modal.tsx` is renamed to:
  `src/components/analytics/edit-user-quota-dialog.tsx`.
- Component export is renamed or aliased to:
  `export function EditUserQuotaDialog(...)`.
- Consumer imports in `src/app/(dashboard)/admin/users/page.tsx` are updated:
  ```tsx
  import { EditUserQuotaDialog } from "@/components/analytics/edit-user-quota-dialog";
  ```
