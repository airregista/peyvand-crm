# Implementation Plan: Brand Logos & Visual Identity Integration

**Branch**: `010-brand-logos-integration` | **Date**: 2026-11-20 | **Spec**: [specs/010-brand-logos-integration/spec.md](file:///e:/AI%20bootcamp/PR/6/specs/010-brand-logos-integration/spec.md)

**Input**: Feature specification from `/specs/010-brand-logos-integration/spec.md` (integrating the 8 extracted SVG logo variants from `logo/` into the application).

---

## Summary

This feature replaces placeholder text boxes (`"پ"`) across the shell sidebar, mobile header, login card, and AI assistant drawer with the official Peyvand CRM vector logo assets. It stages 8 optimized SVG files into `frontend/public/` for metadata/favicons and implements a reusable `<PeyvandLogo>` component supporting dynamic dark/light theme adaptation via CSS variables and `currentColor`.

---

## Technical Context

**Language/Version**: TypeScript 5.x / Next.js 16 (App Router)  
**Primary Dependencies**: React 19, Tailwind CSS 3.4, Lucide React, Next.js metadata API  
**Storage**: Static SVG vector assets in `frontend/public/`  
**Testing**: Vitest (`npm test`), TypeScript compiler (`npm run typecheck`), ESLint (`npm run lint`)  
**Target Platform**: Responsive Web Browsers (Desktop & Mobile, high-DPI / Retina displays)  
**Project Type**: Next.js Web Application Frontend (`frontend/`)  
**Performance Goals**: Zero Cumulative Layout Shift (CLS = 0), instantaneous inline SVG rendering, <2KB vector asset footprints  
**Constraints**: Zero raster dependencies, strict Vazirmatn font alignment, full light/dark theme contrast compliance  
**Scale/Scope**: 8 static SVG files, 1 new shared component (`peyvand-logo.tsx`), 4 modified pages/layouts (`shell.tsx`, `login/page.tsx`, `app/layout.tsx`, `ai-assistant-drawer.tsx`)

---

## Constitution Check

| Principle | Requirement | Status | Notes |
|---|---|---|---|
| **I. Spec-Driven & Docs-First** | All work specified before coding | **PASS** | `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md` created. |
| **II. Component Reusability** | Single shared primitive; zero duplicate styling | **PASS** | Centralizes brand vector mark in reusable `<PeyvandLogo>`. |
| **II. Zero Hardcoded Styling** | CSS variables and semantic theme tokens | **PASS** | Uses `currentColor` and Tailwind tokens for adaptive theme rendering. |
| **II. Typography** | Strictly Vazirmatn font | **PASS** | Persian branding text uses `font-vazirmatn`. |
| **II. RTL Directionality** | RTL logical utility classes | **PASS** | Uses logical margins (`ms-`, `me-`) in brand lockups. |
| **II. Multi-Device Design** | Full desktop & mobile parity | **PASS** | Distinct responsive variants for desktop sidebar, mobile header, and browser icons. |
| **VI. Ponytail Philosophy** | Minimal code, clean standard SVGs | **PASS** | Pure standard SVG paths, zero heavy image dependencies. |

---

## Project Structure

### Documentation

```text
specs/010-brand-logos-integration/
├── spec.md              # Feature specification
├── plan.md              # This implementation plan
├── research.md          # Architectural decisions & theme adaptation strategy
├── data-model.md        # Props interface, sizes, and variant models
├── quickstart.md        # Static asset verification & visual smoke test guide
└── contracts/
    └── logo-contracts.md # Component API & integration contracts
```

### Source Code Layout

```text
frontend/
├── public/
│   ├── favicon.svg              # 32x32 vector browser tab icon
│   ├── app-icon.svg             # 256x256 squircle PWA/mobile icon
│   ├── logo-adaptive.svg        # Dynamic theme-aware SVG
│   ├── logo-light.svg           # Light theme Obsidian/Lime mark
│   ├── logo-dark.svg            # Dark theme Ice White/Lime mark
│   ├── logo-mono-black.svg      # Monochrome black
│   ├── logo-mono-white.svg      # Monochrome white
│   └── logo-horizontal.svg      # Full horizontal lockup
└── src/
    ├── app/
    │   ├── layout.tsx           # Configure icons metadata in Next.js root layout
    │   ├── (auth)/login/page.tsx# Mount PeyvandLogo on login card
    │   └── (dashboard)/reporting/page.tsx # Mount horizontal logo header for executive reporting & print
    └── components/
        ├── shared/
        │   └── peyvand-logo.tsx # Reusable brand component (NEW)
        ├── layout/
        │   └── shell.tsx        # Mount PeyvandLogo in sidebar, mobile topbar, drawer
        └── assistant/
            └── ai-assistant-drawer.tsx # Mount PeyvandLogo in AI assistant header
```

---

## Complexity Tracking

> *Zero violations. No deviations to justify.*

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| None | N/A | N/A |
