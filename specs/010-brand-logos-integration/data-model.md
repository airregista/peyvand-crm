# Data Model & Type Definitions: 010-brand-logos-integration

**Feature**: `010-brand-logos-integration`
**Status**: Ready
**Date**: 2026-11-20

This document defines the TypeScript models, variant properties, and asset paths for the brand logo system.

---

## 1. Logo Component Contract (`frontend/src/components/shared/peyvand-logo.tsx`)

```typescript
export type LogoVariant = "adaptive" | "light" | "dark" | "mono-black" | "mono-white" | "horizontal" | "icon";
export type LogoSize = "xs" | "sm" | "md" | "lg" | "xl" | number;

export interface PeyvandLogoProps extends React.SVGProps<SVGSVGElement> {
  variant?: LogoVariant;
  size?: LogoSize;
  showWordmark?: boolean;
  className?: string;
}
```

### Dimensions Mapping
- `xs`: 20x20px (Avatars, inline badges)
- `sm`: 28x28px (Mobile headers, notification items)
- `md`: 36x36px (Sidebar brand header, dialog headers)
- `lg`: 48x48px (Login screen hero badge)
- `xl`: 64x64px (Splash screen, full preview)
- `horizontal`: 162x48px or proportional (Reporting banners)

---

## 2. Asset Manifest (`frontend/public/`)

| Filename | Purpose | Dimensions | Color Palette |
|---|---|---|---|
| `favicon.svg` | Browser tab icon | 32x32 viewBox | Simplified emblem, Lime accent |
| `app-icon.svg` | PWA / Apple touch icon | 256x256 | Dark squircle background with centered emblem |
| `logo-adaptive.svg` | Dynamic SVG | 120x120 | `currentColor`, CSS semantic tokens |
| `logo-light.svg` | Light theme mark | 120x120 | Obsidian `#090D12`, Slate `#68727D`, Lime `#C4F91A` |
| `logo-dark.svg` | Dark theme mark | 120x120 | Ice White `#F8FAFC`, Cool Slate `#94A3B8`, Lime `#C4F91A` |
| `logo-mono-black.svg` | Monochrome black | 120x120 | Solid black `#000000` |
| `logo-mono-white.svg` | Monochrome white | 120x120 | Solid white `#FFFFFF` |
| `logo-horizontal.svg` | Horizontal lockup | 540x160 | Full emblem mark + "PEYVAND CLOUD CRM" typography |
