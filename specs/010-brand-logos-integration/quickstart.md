# Quickstart & Verification Guide: 010-brand-logos-integration

**Feature**: `010-brand-logos-integration`
**Status**: Ready
**Date**: 2026-11-20

---

## 1. Static Asset Verification

Verify that all 8 SVG files are staged in `frontend/public/`:

```bash
ls frontend/public/*.svg
# Expected:
# favicon.svg
# app-icon.svg
# logo-adaptive.svg
# logo-light.svg
# logo-dark.svg
# logo-mono-black.svg
# logo-mono-white.svg
# logo-horizontal.svg
```

---

## 2. Automated Quality Gates

```bash
cd frontend
npm run typecheck
npm run lint
npm test
```

---

## 3. Visual Smoke Testing Scenarios

1. **Favicon in Browser Tab**:
   - Open `http://localhost:3000/login`.
   - Inspect browser tab: The official Peyvand favicon must render sharply without blur.
2. **Login Screen**:
   - Verify the top of the login card renders the adaptive vector logo badge above the Persian title.
3. **Sidebar & Mobile Header**:
   - Log in and inspect the desktop sidebar at `http://localhost:3000/dashboard`:
     - Logo renders crisply beside "پیوند CRM".
   - Resize browser to mobile (<768px):
     - Mobile header displays the logo icon.
     - Open mobile hamburger drawer: Top header displays the logo.
4. **Dark / Light Theme Toggle**:
   - Toggle theme using the moon/sun button:
     - Logo strokes and fills adapt smoothly without inverted or missing elements.
