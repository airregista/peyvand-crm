# Research: Brand Logos & Visual Identity Integration

**Feature**: `010-brand-logos-integration`
**Status**: Resolved
**Date**: 2026-11-20

---

## 1. Logo Asset Serving: Static SVG Files vs Inline React Component

### Decision
Extract and stage all 8 production vector assets into `frontend/public/` (`/favicon.svg`, `/app-icon.svg`, `/logo-light.svg`, `/logo-dark.svg`, etc.) for metadata and standalone serving, while implementing a first-class, zero-CLS React component `frontend/src/components/shared/peyvand-logo.tsx` that inlines the adaptive vector paths (`currentColor` + CSS variable tokens).

### Rationale
- Inline vector rendering eliminates network roundtrips and zero-content flashes (Cumulative Layout Shift = 0).
- Inlining enables CSS-driven theme synchronization: as the user toggles dark/light mode via `next-themes` or Tailwind's `.dark` class, the SVG paths dynamically respond to CSS variables without waiting for asset re-fetching or flashing inverted colors.
- Placing the physical SVGs in `frontend/public/` allows Next.js App Router metadata (`layout.tsx`) to directly reference `/favicon.svg` and `/app-icon.svg` for browser tabs and mobile home screen web apps.
- Adheres to Constitution Principle II (Zero hardcoded styling; semantic token mapping) and Principle VI (Ponytail: clean, standard SVG without bloated 3rd-party image libraries).

### Alternatives Considered
- *Using Next.js `<Image src="/logo.svg" ... />`*: Rejected for navigation and shell icons. Next.js `<Image>` introduces async image loading, slight layout shifts, and cannot adapt SVG fill/stroke dynamically to CSS `currentColor` / theme classes.
- *Bundling only one raster PNG*: Rejected. Loses sharpness on 4K/retina displays and cannot scale adaptively down to 16px favicon or up to billboard report exports.

---

## 2. Favicon & Web App Manifest Configuration

### Decision
Update `frontend/src/app/layout.tsx` `metadata` export to configure:
```typescript
icons: {
  icon: [
    { url: "/favicon.svg", type: "image/svg+xml" },
  ],
  apple: [
    { url: "/app-icon.svg", sizes: "256x256", type: "image/svg+xml" },
  ],
}
```

### Rationale
- Modern browsers (Chrome, Edge, Firefox, Safari 16+) natively support SVG favicons (`type: "image/svg+xml"`), providing infinite vector scaling from 16px to 32px with tiny payload size (<2KB).
- `app-icon.svg` contains the pre-rendered squircle container with optimal padding, perfectly fulfilling Apple touch icon and PWA launcher specs.

### Alternatives Considered
- *Converting to `.ico` binary*: Rejected. SVG is universally supported in modern evergreen browsers and avoids binary asset conversions or dependencies.

---

## 3. Component Architecture: `PeyvandLogo` Variants

### Decision
The `PeyvandLogo` component will support variants:
- `adaptive` (Default): Theme-aware vector adapting to light/dark themes using CSS variables and `currentColor`.
- `light`: Explicit Obsidian/Slate/Neon Lime lockup for forced light backgrounds.
- `dark`: Explicit Ice White/Cool Slate/Neon Lime lockup for forced dark containers.
- `horizontal`: Complete horizontal lockup with emblem mark + "PEYVAND CLOUD CRM" typography for report headers and hero banners.
- `icon-only`: Compact square emblem for mobile bars, avatars, and floating triggers.

### Rationale
- Solves all 5 user stories across shell sidebar, mobile header, login card, AI assistant avatar, and report exports with a single configurable component.
