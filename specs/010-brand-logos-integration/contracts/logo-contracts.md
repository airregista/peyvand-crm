# Contract: Brand Logo Integration

**Spec Reference**: `specs/010-brand-logos-integration/spec.md`

---

## 1. Component Export (`frontend/src/components/shared/peyvand-logo.tsx`)

```tsx
import * as React from "react";

export type LogoVariant = "adaptive" | "light" | "dark" | "mono-black" | "mono-white" | "horizontal" | "icon";
export type LogoSize = "xs" | "sm" | "md" | "lg" | "xl" | number;

export interface PeyvandLogoProps extends React.SVGProps<SVGSVGElement> {
  variant?: LogoVariant;
  size?: LogoSize;
  showWordmark?: boolean;
  className?: string;
}

export function PeyvandLogo({
  variant = "adaptive",
  size = "md",
  showWordmark = false,
  className,
  role = "img",
  "aria-label": ariaLabel = "پیوند CRM",
  ...props
}: PeyvandLogoProps): React.JSX.Element;
```

---

## 2. Integration Sites Contract

### Sidebar Navigation (`frontend/src/components/layout/shell.tsx`)
```tsx
// Replaces <div className="h-9 w-9 rounded-2xl bg-primary flex items-center justify-center text-primary-foreground font-black text-sm">پ</div>
<Link href="/dashboard" className="flex items-center gap-3">
  <PeyvandLogo size="md" variant="adaptive" />
  <div className="flex flex-col">
    <span className="text-sm font-extrabold tracking-tight">پیوند CRM</span>
    <span className="text-[10px] text-muted-foreground font-medium">سامانه هوشمند فروش</span>
  </div>
</Link>
```

### Mobile Header & Drawer (`frontend/src/components/layout/shell.tsx`)
```tsx
// Principle II compliance: Enforce minimum 44x44px touch target on mobile wrapper
<Link href="/dashboard" className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2">
  <PeyvandLogo size="sm" variant="adaptive" />
</Link>
```

### Login Screen (`frontend/src/app/(auth)/login/page.tsx`)
```tsx
// Replaces <div className="mx-auto h-12 w-12 rounded-3xl bg-primary flex items-center justify-center text-primary-foreground font-black text-xl">پ</div>
<div className="mx-auto flex justify-center mb-2">
  <PeyvandLogo size="lg" variant="adaptive" />
</div>
```

### Layout Metadata (`frontend/src/app/layout.tsx`)
```tsx
export const metadata: Metadata = {
  title: "سامانه مدیریت ارتباط با مشتریان پیوند (Peyvand CRM)",
  description: "سامانه یکپارچه ارتباط با مشتریان و اتوماسیون هوشمند فروش پیوند",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/app-icon.svg", sizes: "256x256", type: "image/svg+xml" }],
  },
};
```
