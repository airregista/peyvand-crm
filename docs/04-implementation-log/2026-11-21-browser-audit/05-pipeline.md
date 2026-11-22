# Pipeline/Kanban Module — Browser QA Audit (NEW BUILD, authoritative)

- **Date:** 2026-11-22 (run started 2026-11-21 late night)
- **Tester:** QA subagent (browser tools + playwright-cli)
- **Role:** sales_manager — سارا احمدی (۰۹۱۲۹۸۷۶۵۴۳), login via OTP `12345` — OK
- **Frontend:** http://localhost:3000/pipeline (Next.js 16, RTL) · **Backend:** http://localhost:8000
- **Test data:** «تست-معامله-مرورگر-۲» created, stage-moved, edited, Won, Lost, left on board as `lost` (no delete exists — see A7)
- **Console errors during whole run:** 0 (only pre-login 401 from stale session, expected)
- Screenshots are in the same folder as this report (relative paths below).

---

## Section A — Functional

### A1. Board renders — **PASS**
4 stages render: تماس و کشف نیاز (۱۰) / ارائه دموی محصول / صدور پیش‌فاکتور / مذاکره و عقد قرارداد; header shows «۱۱ معامله فعال» + «مجموع ارزش فرصت‌ها: ۵۸۶,۰۶۵,۶۵۵ تومان»; cards show title + customer + amount.
- RTL column order correct: stage-1 x≈845 > stage-2 x≈503 > stage-3 x≈177 > stage-4 x≈-180 (first stage on the RIGHT). `dir=rtl` confirmed.
- Per-column: deal count + «احتمال برد: n٪» + column total (e.g. ۴۰۱,۰۶۵,۶۵۵ تومان).
- Screenshots: `a1-board.png`, `a1-board-col4.png` (col 4 after scroll), `a1-board-scrolled-left.png` (stuck scroll — see B9).

### A2. Create deal «تست-معامله-مرورگر-۲» — **PASS**
Form: title + value (with live «معادل: ۱۵۰,۰۰۰,۰۰۰ تومان» hint) + customer combobox (searchable, shows name+phone, test customers «تست-لید-مرورگر» present) + stage selector.
POST /api/v1/deals → 201; board refetched; card appeared immediately, header updated ۱۱→۱۲, total ۵۸۶→۷۳۶ میلیون, column ۱۰→۱۱ + ۴۰۱→۵۵۱ میلیون. No refresh needed.
- Screenshot: `a2-created.png` (card visible bottom of col 1).

### A3. Move between stages (drag&drop) — **PASS (with UX caveat B10)**
HTML5 DnD on cards (`draggable=true`, cursor grab/grabbing). Mouse-drag card from col1 → col2 header area: PATCH `/deals/{id}/stage` → 200, board refetched, counts/totals moved correctly (col1 ۱۰/۴۰۱M ↔ col2 ۱/۱۵۰M). No duplicates/ghosts (12 unique cards each check).
- Screenshot: `a3-after-dnd.png` (card «تست-معامله-مرورگر-۲» now in col 2, totals updated).
- Cards also have hover «مرحله قبل/مرحله بعد» chevron buttons — verified working (later moved the lost deal col2→col1 via «مرحله قبل»).

### A4. Won / Lost transitions — **PARTIAL FAIL**
- **Won:** Sheet has «موفق (Won)» button → immediate PATCH `{"status":"won"}` → 200, **no confirmation dialog**. Status label in sheet becomes «موفق (برنده)» and button becomes «بازگشایی مجدد معامله» (reopen works → back to `open`).
  - **BUG:** won deal **stays on the open board** in its stage column, still draggable between stages, still counted in «۱۲ معامله فعال» and «مجموع ارزش فرصت‌ها» — no Won column/section, no green styling, no badge on card (card bg `#fff`, border default). API board payload keeps it under the stage with `status:"won"`.
  - Screenshots: `a4-won-sheet.png` (sheet correct), `a4-lost-card.png` (card on board, zero visual distinction — same as won).
- **Lost:** «باخت (Lost)» → **good flow**: dedicated dialog «ثبت علت از دست رفتن معامله» with enum (قیمت بالا و عدم توافق مالی / عدم تطابق ویژگی‌ها / انتخاب رقیب / انصراف خریدار / عدم پاسخگویی) + optional notes → PATCH 200 with lost_reason fields.
  - **BUG (same as won):** lost deal stays on the active board (status `lost`, still counted in active total + pipeline value), no red styling/badge, still draggable (dragged it col2→col1 after losing — stage changes while lost). Only the sheet label «باخت (از دست رفته)» reflects it.
  - Screenshots: `a4-lost-board.png` (lost-reason dialog + board), `a4-lost-card.png`.

### A5. Deal detail sheet — **PARTIAL PASS**
Sheet (dialog) renders: title, linked customer («مشتری: تست-لید-مرورگر»), current status + Won/Lost actions, editable value with live تومان hint, stage combobox (with per-stage probability), «ذخیره تغییرات».
- **Missing:** owner field, expected close date, activities/timeline, last-activity/rotten indicator, lost-reason display on a lost deal — none render (see C13).

### A6. Edit deal — **PASS**
Renamed to «تست-معامله-مرورگر-۲-ویرایش», amount 150,000,000→200,000,000 → PATCH 200, toast «تغییرات معامله ذخیره شد…», board + header updated; after full page reload still «۲۰۰,۰۰۰,۰۰۰ تومان» (persisted).

### A7. Delete/close deal — **FAIL (feature absent)**
No delete affordance anywhere: card hover shows only «مرحله قبل/بعد» chevrons; sheet has only ذخیره/بستن/بازگشایی; no owner/list view on /pipeline. API has **no DELETE /deals/{id}** (405) and no soft-delete path; OpenAPI only lists POST/GET/PATCH/board/export. Trash API accepts deal restore/purge paths but nothing produces deal trash items. **A deal can never be removed once created** — test deal left on board as `lost`.

### A8. Owner filter / board reload — **FAIL (absent) / PASS (reload)**
No owner filter, no search, no status filter, no pipeline selector on /pipeline (only button = «معامله جدید»). Board reload after all mutations was sane every time: correct counts, no dupes/ghosts (12 unique cards each recheck).

---

## Section B — UI/UX review

### B9. Kanban RTL — **PASS with issues**
- Column order RTL-correct (first stage right). Headers (h3) right-aligned, count chip + probability + total beneath — clean.
- Amounts consistently Persian digits + thousands separators + تومان (۱۵۰,۰۰۰,۰۰۰ تومان, ۵۸۶,۰۶۵,۶۵۵ تومان) — consistent everywhere. Probability also Persian (۱۰٪).
- **Issue (minor):** horizontal scroll is finicky — programmatic `scrollLeft=300` snapped back to 0 (RTL + `snap-x`); only negative scrollBy moved. Board must be scrolled to see col 4; no scroll affordance/shadow/indicator. `a1-board-scrolled-left.png` shows attempt stuck.

### B10. Drag&drop affordance — **MIXED**
- Good: `cursor-grab`/`active:cursor-grabbing`, native drag ghost follows cursor (`b10-drag-ghost.png`).
- Bad: **no drop-target highlight** — hovering a column mid-drag changes nothing (all 4 columns kept identical border `rgba(224,229,235,.6)` / transparent bg). Drop must land on the column header area; dropping on empty column body did not register in first attempt — had to target header. Discoverability relies on the «مرحله قبل/بعد» chevrons, which are a decent fallback (visible on hover, titled).

### B11. Won/Lost visual distinction — **FAIL**
None on the board: won and lost cards are pixel-identical to open cards (same classes, same border/bg). Distinction exists only inside the sheet text label. Not colorblind-relevant since there is no color at all — the problem is absence, not palette.

### B12. Mobile 390×844 — **PASS**
Board container scrolls horizontally per column (`overflow-x-auto snap-x`, content 1328px vs 358px viewport); column width 286px fits; card text 12px bold title + 11px muted — readable. Sidebar collapses to hamburger drawer. Scrolling works by touch/trackpad (same RTL snap quirk as B9).
- Screenshots: `b12-mobile.png`, `b12-mobile-scrolled.png`.

---

## Section C — Feature review vs typical CRM kanban

### C13. What exists
Column deal count + column total (تومان), per-stage win probability («احتمال برد: n٪»), weighted-ish header total («مجموع ارزش فرصت‌ها»), lost-reason taxonomy with notes, stage chevrons as DnD alternative, live amount conversion hint in forms, customer linkage on card + sheet.

### What's missing (typical CRM kanban)
- **Won/Lost columns or sections** (critical — closes the A4 gap)
- **Delete/archive deal** (critical — A7)
- **Owner avatar/name on card + owner filter** (sales_manager currently blind to assignment)
- **Expected close date on card + overdue highlighting** (API field `expected_close_date` exists, unused in UI)
- **Activity count chip / last-activity age on card** (API sends `last_activity_at`, `is_rotten` + stage `rotten_days` — UI never shows «فرصت پوسیده»)
- **WIP limits per stage** (no warning on col1 holding 11 deals)
- **Deal search / quick filter / status toggle (open/won/lost)** 
- **Multiple pipelines selector** (API has `/deals/pipeline/{id}`, UI hardcodes one)
- **Weighted pipeline value** (probability × value) alongside raw total
- **Card badges for source/rotten/has-activities; drag-to-reorder within column**

---

## Bugs found

| # | Severity | Bug | Repro |
|---|----------|-----|-------|
| 1 | **High** | Won/Lost deals remain on the active board, still counted in «n معامله فعال» and «مجموع ارزش فرصت‌ها», no Won/Lost column, no visual badge/color | /pipeline → open deal sheet → «موفق (Won)» or «باخت (Lost)» → close sheet; card stays in stage column; header count unchanged (12) |
| 2 | **High** | No way to delete a deal (UI + API: DELETE /deals/{id} → 405; no soft-delete) | Create any deal → try to remove it from UI or API — impossible; test data permanently pollutes board |
| 3 | **Medium** | Lost deal can still be dragged between stages (stage moves while status stays `lost`) | Lose a deal → drag card (or «مرحله قبل») → PATCH stage succeeds; lost deal teleports columns with no meaning |
| 4 | **Medium** | Won transition has no confirmation dialog (Lost does); one accidental click instantly marks won | Sheet → click «موفق (Won)» → PATCH fires immediately |
| 5 | **Low** | No drop-target highlight during drag; drop only registers on column header area | Start dragging a card, hover columns — zero visual feedback (`b10-drag-ghost.png`) |
| 6 | **Low** | RTL horizontal scroll sticks (programmatic positive `scrollLeft` snaps back to 0 with `snap-x`); no scroll indicator for off-screen col 4 | /pipeline at 1280px → try scrolling board left-to-right |
| 7 | **Low** | Won/Lost state invisible on card even in sheet-only form: no icon/badge; only sheet text label changes | Compare card before/after Won — identical pixels |

## Feature/UX suggestions (prioritized)

1. **P0 — Won/Lost columns or filter sections** on the board (or auto-remove won/lost from active columns into summary chips with counts/values).
2. **P0 — Delete (soft) deal** with confirm dialog → moves to سطل بازیافت (trash endpoints already exist for other entities).
3. **P1 — Owner chip + owner filter** on board header (API already returns `owner` per deal).
4. **P1 — Expected-close-date + rotten indicator on cards** (fields already in API payload: `expected_close_date`, `is_rotten`, `last_activity_at`).
5. **P1 — Drop-target highlight** (ring/bg on hovered column during drag) + allow drop anywhere in column body.
6. **P2 — Confirmation for Won** (mirror the Lost-reason dialog pattern, e.g. optional win summary).
7. **P2 — Search box + status toggle (open/won/lost)** and pipeline selector.
8. **P2 — WIP limit warning** per stage + weighted pipeline total (Σ value×probability).
9. **P3 — Scroll affordance** (edge fade/arrow) for the RTL board on narrow screens.

---

### Environment note
This run overwrote the stale aborted audit for /pipeline. Test deal left on board: «تست-معامله-مرورگر-۲-ویرایش» (status `lost`, stage «تماس و کشف نیاز») — cannot be cleaned up (Bug 2).
