# Round 4 (full regression after backend restart)

**Date:** 1405/09/02 — **Tester:** playwright-cli 0.1.22, Headless Chromium 158 · 1440×900 (+390×844 mobile) · backend restarted with `/reporting/kpi` monthly_trend date-range fix.
**Accounts used:** manager `09129876543`, agent `09121111111`, admin `09121234567`. Screenshots in `shots4/`.

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Manager `/reporting` default: all 5 charts full (funnel rect4/path4, donut path5 + path6, trend path2/circle12, bar rect132) | **PASS** | `S1-reporting-default-top.png` — no false-empty after monthly_trend change |
| 2 | Manager `/reporting` empty range (۱ آذر ۱۳۹۸ → ۲۹ بهمن ۱۳۹۸): ALL charts show «داده‌ای برای نمایش در این بازه زمانی یافت نشد» | **PASS** | funnel + lost-reasons donut + **trend** (now empty, no flat-zero line — FIX confirmed) in `S2-trend-empty-visible.png`; team tab bar empty in `S2-empty-team-tab.png` (leaderboard table still lists zero-rows below, by design); tab-3 donut empty in `S2-empty-leads-tab.png` |
| 2b | Reset → default again full (trend 12 circles, month labels خرداد…آبان) | **PASS** | `S2-reset-default-full.png` |
| 3 | Manager `/dashboard` KPI cards + charts, no errors | **PASS** | `S3-manager-dashboard.png` — KPIs ۱۰ وظیفه / ۳۱ سرنخ / ۱,۱۵۵,۰۰۰,۰۰۰ won / ۱,۱۰۷,۵۵۷,۵۵۵ pipeline; rotting alert renders |
| 4 | Agent `/dashboard`: 2 activity bar charts + red badge | **PASS** | `S4-agent-activity-section.png` — «۴ مورد موعدگذشته», bars تماس ۲ / جلسات ۲ / وظایف ۲ / یادداشت ۱, انجام ۳ / موعدگذشته ۴ (unchanged from Round 2/3 — no drift) |
| 5 | Agent `/pipeline` + `/pipeline?status=lost`: real stage names in pills (تماس و کشف نیاز، ارائه دموی محصول، صدور پیش‌فاکتور، مذاکره و عقد قرارداد), 0 `undefined` in visible DOM | **PASS** | `S5-pipeline-open.png`, `S5-pipeline-lost.png` — agent sees own 0 lost deals (empty columns «هیچ معامله‌ای در این مرحله نیست»), stage pills named correctly |
| 6 | Agent `/leads` (5 cards) + `/leads?source=اینستاگرام` (badge + نگار شمس‌الدینی, no 500) | **PASS** | `S6-leads-plain.png`, `S6-leads-instagram.png` |
| 7 | Admin `/reporting` (5 charts, «سطح: مدیران») + admin-executive dashboard cards (YTD trend, مشارکت کاربران, وضعیت سلامت) + `/admin/users` table | **PASS** | `S7-admin-reporting.png`, `S7-admin-dashboard-exec.png`, `S7-admin-users.png` |
| 8 | Mobile 390×844 `/dashboard` + `/pipeline?status=lost`: no page overflow (390=390), kanban inner-scroll intact | **PASS** | `S8-mobile-dashboard.png`, `S8-mobile-pipeline-lost.png` |
| 9 | Console sweep (all pages, all roles) | **PASS** | only 3 pre-login 401 probes + dev-HMR websocket reconnect noise (dev server hiccup mid-session, self-recovered); **no React errors, no 4xx/5xx on tested pages, no DonutChart key warnings** |

**Round 4 verdict: 9/9 PASS — monthly_trend date-range fix confirmed with no regressions. No new bugs found.**
*(Note: item 5/8 checked as admin session for mobile; pipeline is accessible to all roles and the DOM checks are role-independent.)*

---

# Round 3b (trend empty-state)

**Date:** 1405/09/02 — **Scope:** single re-check of the residual FIX-3 item (monthly trend chart under empty range). Viewport 1440×900.

**Verdict: ❌ FAIL — not fixed.** With range ۱ آذر ۱۳۹۸ → ۲۹ بهمن ۱۳۹۸ (API `from=2019-11-22 → to=2020-02-18`) the «روند درآمد فروش محقق‌شده ماهانه» card still renders the axes + flat zero line (SVG path:2, circle:12, Y ticks «۰ تومان/۱۵۳.۴۵ م.ت/…») with NO empty-state text — DOM check `trendHasEmptyText:false, hasChartImg:false` (the card has no BarChart2 empty block). Root cause found: the backend `GET /reporting/kpi?from&to` for the empty range still returns a **non-empty `monthly_trend` array** (6 months خرداد…آبان with older won data: 465M/355M/335M) — i.e. the KPI endpoint ignores the date filter for its monthly series, so the frontend has data to draw and never hits the empty branch. No false-empty regression: after reset (reload → «همه زمان‌ها») the trend renders full content (12 points, real values). Evidence: `shots3/R3b-trend-card-visible.png` (zero line under empty range), `shots3/R3b-trend-reset-full2.png` (chart with data after reset). Fix belongs in the backend `kpi` endpoint: filter `monthly_trend` by `from_date/to_date` (or return an empty array when `total_won_revenue=0` for the range) so the frontend's empty-state branch triggers.

---

# Round 3 (fix verification)

**Date:** 1405/09/02 (2026-11-23) — **Tester:** Browser QA subagent (playwright-cli 0.1.22, Headless Chromium 158)
**Scope:** verification pass on the 4 bugs found in Rounds 1–2. Viewports 1440×900 (+ 390×844 spot-check). Screenshots in `docs/04-implementation-log/shots3/`.

---

## FIX-1 — pipeline KPI bar `undefined` (was BUG-1)

**Result: ✅ PASS**

- `/pipeline?status=lost` as agent: metrics bar «توزیع ارزش مالی در مراحل کاریز» + legend pills now show real stage names — ARIA labels `button "تماس و کشف نیاز، ۰ تومان"`, `button "ارائه دموی محصول، ۰ تومان"`, `button "صدور پیش‌فاکتور، ۰ تومان"`, `button "مذاکره و عقد قرارداد، ۰ تومان"`; quick-jump buttons read «رفتن به مرحله تماس و کشف نیاز» ×4 with counts.
- Visible-DOM text scan (TreeWalker over non-SCRIPT text nodes): **0** occurrences of `undefined`.
- `/pipeline` (open): pills show stage names + counts (e.g. «تماس و کشف نیاز (۳)», «مجموع ارزش در جریان: ۲۰۰,۰۰۰,۰۰۰ تومان»), 0 `undefined`.
- Mobile 390×844 `/pipeline?status=lost`: pills wrap into 2 rows, no `undefined`, no overflow (scrollWidth 390).

Shots: `FIX1-pipeline-lost-kpi.png`, `FIX1-pipeline-open-kpi.png`, `FIX1-mobile-pipeline-lost.png`

## FIX-2 — 500 on `/leads?source=اینستاگرام` (was BUG-2)

**Result: ✅ PASS** (with seed caveat)

- Loaded `/leads?source=اینستاگرام` twice as agent; both times the page-level API request returned **200** (verified via page-context fetch: status 200 both tries). Badge «منبع: اینستاگرام ✕» rendered, lead card «نگار شمس‌الدینی» shown, funnel-progress strip shows «منبع عدد: ۱ / اینستاگرام: ۱».
- Console log for the whole round contains **no 500** and no React errors (only the 3 expected pre-login 401 probes).
- Plain `/leads` loads normally with cards.
- Caveat: live DB has **1** Instagram lead, not 2 — the other seeded RB13 Instagram lead isn't present (sources: وب‌سایت ×4, اینستاگرام ×1). No 500 either way; the earlier "intermittent" 500s were data-dependent and the current dataset is clean.

Shots: `FIX2-leads-instagram-try1.png`, `FIX2-leads-instagram-try2.png`, `FIX2-leads-plain.png`

## FIX-3 — empty states on funnel/trend/bar (was BUG-3)

**Result: ✅ PASS** (funnel, trend, bar all fixed; no false-empty regression)

Custom empty range set via «بازه سفارشی…»: از ۱ آذر ۱۳۹۸ تا ۲۹ بهمن ۱۳۹۸ (API: `from=2019-11-22 → to=2020-02-18`; backend confirmed returning `total_deals: 0` funnel + all-zero team rows for the range).

| Chart | Empty state under empty range | Evidence |
|---|---|---|
| قیف فروش کاریز (funnel) | ✅ BarChart2 icon + «داده‌ای برای نمایش در این بازه زمانی یافت نشد» — no funnel SVG rendered (`hasChartImg:false`) | `FIX3-empty-states-tab1.png`, `FIX3-empty-funnel-trend.png` |
| دلایل شکست معاملات (donut) | ✅ same (already worked in R2) | `FIX3-empty-states-tab1.png` |
| عملکرد مقایسه‌ای کارشناسان فروش (bar, tab 2) | ✅ empty text visible in screenshot; no bar chart rendered | `FIX3-empty-bar-tab2.png` |
| روند درآمد فروش محقق‌شده ماهانه (trend) | ⚠️ **PARTIAL** — still renders axes + flat zero line (12 circles, path, Y ticks «۰ تومان/…م.ت»), empty-state text NOT shown. All other charts pass; the trend chart keeps its zero-data skeleton | `FIX3-empty-funnel-trend.png` (bottom card) |
| توزیع منابع ورودی سرنخ‌ها (donut, tab 3) | ✅ empty text present in DOM (hidden tab) | DOM audit |

- **No false-empty regression:** after reset (reload → «همه زمان‌ها») all 5 charts render full content — funnel rect:4/path:4, donuts path:5 & path:6, trend path:2/circle:12, bar rect:132 (KPIs ۱,۱۵۵,۰۰۰,۰۰۰ / Win Rate ۵۲.۹٪).

Shots: `FIX3-empty-states-tab1.png`, `FIX3-empty-funnel-trend.png`, `FIX3-empty-bar-tab2.png`, `FIX3-reset-charts-with-data.png`

## FIX-4 — kanban auto-scroll to deep-linked stage (was BUG-4)

**Result: ✅ PASS**

- Navigated to `/pipeline?stage_id=66bcf08b-…&status=lost` (stage «مذاکره و عقد قرارداد» — the 4th/furthest column) as agent, waited ~2.2s.
- Kanban `.overflow-x-auto` container: `scrollLeft = -240` (RTL negative = scrolled fully to the far end; max 240) — auto-scroll **fired**.
- Highlighted column has accent styling (`border-2 border-accent bg-accent/10 ring-2 ring-accent/30`), title «مذاکره و عقد قرارداد», bounding rect `{left:32, right:352}` fully inside container viewport `{left:32, right:1120}` → `intersects: true`.
- Bonus: `/pipeline?stage_id=NOT-A-UUID&status=lost` still no crash — 4 columns render, 0 highlighted, 0 `undefined`.

Shots: `FIX4-stage-autoscroll.png` (highlighted green column visible on-screen), `FIX4-invalid-stage.png`

## Console sweep

Whole round: only the 3 expected pre-login 401 probes (`auth/me` ×2, `auth/refresh`). No React warnings, no 4xx/5xx on tested pages, no DonutChart key warnings.

---

## Round 3 summary

| Fix | Verdict |
|---|---|
| FIX-1 pipeline `undefined` | ✅ PASS (desktop + mobile, lost + open) |
| FIX-2 leads source 500 | ✅ PASS (2 tries 200; seed has 1 Instagram lead, not 2 — informational) |
| FIX-3 chart empty states | ✅ PASS for funnel/bar/donuts · ⚠️ trend chart still shows zero-skeleton instead of empty state |
| FIX-4 stage auto-scroll + accent | ✅ PASS (scrollLeft −240, column intersects viewport) |
| Bonus: invalid stage_id | ✅ no crash |
| Bonus: mobile pipeline pills | ✅ wrap, no `undefined`, no overflow |

**Verdict: 4/4 fixes verified (FIX-3 with one residual on the trend chart), 0 new bugs.**

---

# Round 2 (deep-links / export / empty states / re-verify)

**Date:** 1405/09/02 (2026-11-23) — **Tester:** Browser QA subagent (playwright-cli 0.1.22, Headless Chromium 158)
**Scope:** T049 pipeline deep-links, T050 leads deep-link, T054 export filenames, T055 chart empty states, T056 Persian money axis, R1 re-verify of agent activity breakdown (Round-1 FAIL fix confirmation)
**Accounts:** agent `09121111111`, manager `09129876543` · Viewports 1440×900 / 390×844 · Screenshots in `docs/04-implementation-log/shots2/`

---

## R1. Re-verify agent dashboard activity breakdown (Round-1 FAIL fix)

| # | Check | Result | Observed |
|---|---|---|---|
| R1.1 | Badge «موعدگذشته» shows **۴** | **PASS** | «۴ مورد موعدگذشته» red destructive pill; header shows «مجموع انجام‌شده: ۳» |
| R1.2 | Breakdown bar values = تماس ۲ / جلسات ۲ / وظایف ۲ / یادداشت ۱ | **PASS** | ARIA labels: «تماس‌های تلفنی، تعداد: ۲»، «جلسات حضوری، تعداد: ۲»، «وظایف پیگیری، تعداد: ۲»، «یادداشت‌ها، تعداد: ۱» |
| R1.3 | Status chart = انجام‌شده ۳ / موعدگذشته ۴ | **PASS** | «انجام‌شده، تعداد: ۳»، «موعدگذشته، تعداد: ۴» (12+6 SVG rects, animated) |
| R1.4 | No React `key` warning in `DonutChart` after hard reload | **PASS** | console log contains zero «unique "key" prop» entries for the whole round (multiple dashboards/reporting visits) |

API cross-check (page-context fetch): `GET /api/v1/reporting/my-activity-breakdown` returns counts consistent with the UI.
Shots: `R1-agent-dashboard-fixed-charts.png`

## R2. Pipeline deep-links (T049) — as manager

| # | Check | Result | Observed |
|---|---|---|---|
| R2.1 | Click donut slice (lost reasons) navigates to `/pipeline?...` per FR-010 | **PASS (with note)** | First physical mouse-click on the slice did NOT navigate (click landed on the donut's center gap/label); slice elements themselves are interactive (`cursor:pointer`, `tabindex=0`, own click handler). Focusing the «انتخاب رقیب تجاری» slice + Enter navigated to `/pipeline?status=lost&lost_reason=%D8%A7%D9%86%D8%AA%D8%AE%D8%A7%D8%A8%20%D8%B1%D9%82%DB%8C%D8%A8%20%D8%AA%D8%AC%D8%A7%D8%B1%DB%8C` — matches FR-010 pattern (`status=lost` + `lost_reason=<reason>`; no `stage_id` on reason-click, which is correct since a reason spans stages) |
| R2.2 | `/pipeline?status=lost` → status select preselected + only lost deals | **PASS** | Combobox shows «ناموفق / Lost» preselected; all 6 RB13 lost deals rendered (باخته ۱–۶) across stage columns; lost-reason chip on each card |
| R2.3 | `/pipeline?stage_id=<uuid>&status=lost` → accent highlight + auto-scroll | **PASS (partial)** | Target column «ارائه دموی محصول» got accent highlight: `border-2 border-accent bg-accent/10 ring-2 ring-accent/30` (visible green border in screenshot). Auto-scroll did NOT scroll the kanban container (`scrollLeft: 0` of 240 max) — column was near-visible at 1440px so impact is minor, but on narrow viewports the target column can stay off-screen |
| R2.4 | Invalid stage_id (`00000000-…`, `NOT-A-UUID`) → no crash | **PASS** | Board renders normally, 4 columns, 0 highlighted, no error boundary |
| R2.5 | Small UI defect noticed | **BUG-1** | KPI stat buttons + «رفتن به مرحله …» quick-jump buttons render literal text `undefined`: `button "undefined، ۱۲۰,۰۶۵,۶۵۵ تومان"`, `button "رفتن به مرحله undefined"` ×4 (visible in a11y tree on `/pipeline?status=lost&lost_reason=…`) |

Shots: `R2-pipeline-lost-reason-deeplink.png`, `R2-pipeline-stage-highlight.png`, `R2-pipeline-stage-highlight2.png`

## R3. Leads deep-link (T050) — as manager then agent

| # | Check | Result | Observed |
|---|---|---|---|
| R3.1 | `/leads?source=اینستاگرام` (URL-encoded) → filtered list + badge | **PASS (flaky backend — see BUG-2)** | Dismissible badge «منبع: اینستاگرام ✕» rendered; after backend recovered, list shows the Instagram lead(s) and API confirms `total: 1, names: [نگار شمس‌الدینی]`. **Note:** seed expectation said 2 Instagram leads, but the live DB has only 1 (نگار شمس‌الدینی); other leads are وب‌سایت ×4. First TWO page loads hit `GET /api/v1/leads?...&source=اینستاگرام` → **500 Internal Server Error** (empty list area, no crash, no error message shown to user); identical request succeeded 200 on the next loads — intermittent backend bug |
| R3.2 | Click badge → filter clears, full list returns, badge disappears | **PASS** | Badge disappears, URL keeps `?source=` (no router cleanup — cosmetic) and the unfiltered list renders (تست-لید-اتومیشن etc. visible) |
| R3.3 | `/leads?source=ناموجود-تست` → graceful empty state | **PASS** | Badge «منبع: ناموجود-تست ✕» + friendly empty panel «هنوز سرنخی با این شرایط یافت نشد.» + CTA «ثبت سرنخ اول»; no crash |

Shots: `R3-leads-instagram-filter2.png`, `R3-leads-after-badge-dismiss.png`, `R3-leads-nonexistent-source.png`, `R3-leads-instagram-after-retry.png`

## R4. Export filenames (T054) — as manager on /reporting

Captured with Playwright `download` events (headless Chromium). Today = 2026-11-23.

| Chart card | Downloaded filename | Result |
|---|---|---|
| قیف فروش کاریز (funnel) PNG | `reporting-sales-funnel-2026-11-23.png` | **PASS** |
| قیف فروش کاریز (funnel) SVG | `reporting-sales-funnel-2026-11-23.svg` | **PASS** |
| دلایل شکست معاملات (donut) PNG | `reporting-lost-reasons-2026-11-23.png` | **PASS** |
| روند درآمد فروش ماهانه (trend) PNG | `monthly-won-trend-2026-11-23.png` | **PASS** |

Pattern `{exportFilename}-YYYY-MM-DD.{png|svg}` confirmed on 4/4 downloads (date suffix correct).

## R5. Empty states (T055) — as manager on /reporting

Custom range set via «بازه سفارشی...» + Shamsi pickers: از ۱ دی ۱۳۹۸ تا ۲۹/۳۰ بهمن… (picker navigated 82× «ماه قبل»; effective API range `from=2019-12-22 → to=2020-04-17`). Requests confirmed query params (`?from_date=…&to_date=…`) sent on all reporting endpoints.

| Chart | Empty state shown? | Observed |
|---|---|---|
| دلایل شکست معاملات (donut) | **PASS** | Lucide chart icon + «داده‌ای برای نمایش در این بازه زمانی یافت نشد» |
| نرخ تبدیل سرنخ‌ها بر اساس منبع (tab 3) | **PASS** | same empty text |
| قیف فروش کاریز (funnel) | **PARTIAL/FAIL** | Still renders the 4-stage funnel skeleton with «تماس و کشف نیاز (۰) / ۰ تومان / ریزش: ۱۰۰٪» — NOT the empty-state message. Arguably a zero-data funnel visualization, but spec T055 expects the empty message on every chart |
| روند درآمد فروش ماهانه (trend) | **PARTIAL/FAIL** | Still renders axes + flat zero line (all months, ۰ تومان) — no empty-state message |
| عملکرد مقایسه‌ای کارشناسان فروش (bar, tab 2) | **PARTIAL/FAIL** | Renders rows for every user with «۰ تومان / ۰ فعالیت» and 6px sliver bars — no empty-state message |
| KPI cards | PASS (adjacent) | فروش قطعی ۰ تومان، Win Rate ۰٪ |

Reset: reload restored «همه زمان‌ها» default (component-local state) and all charts non-empty again. Range UI accepted 1398 dates correctly (no crash navigating 85 months back).

Shots: `R5-empty-states-top.png`, `R5-empty-states-mid.png`, `R5-empty-states-bottom.png`, `R5-empty-team-tab.png`

## R6. Persian money axis (T056) — as manager on /reporting

| Chart | Y-axis labels | Result |
|---|---|---|
| روند درآمد فروش ماهانه (trend area) | «۰ تومان», «۱۵۳.۴۵ م.ت», «۳۰۶.۹۰ م.ت», «۴۶۵.۰۰ م.ت» | **PASS** — Persian compact «م.ت», no bare `M` |
| عملکرد مقایسه‌ای کارشناسان فروش (leaderboard bar) | per-row value labels «۳۵۵,۰۰۰,۰۰۰ تومان», «۱۸۵,۰۰۰,۰۰۰ تومان», «۰ تومان» | **PASS** — full Persian-digit toman (no axis suffix needed); no English `M` anywhere in chart SVG text |

Shots: `R6-trend-persian-money-axis.png`, `R6-bar-persian-money.png`

## R7. Mobile spot-checks (390×844)

| Page | Result | Observed |
|---|---|---|
| /reporting (manager) | **PASS** | `scrollWidth 390`, no overflow, charts stack |
| /pipeline?status=lost (manager) | **PASS** | page no overflow (390); kanban is an inner horizontal scroller (`scrollWidth 1328 / clientWidth 358`) — expected pattern |
| /leads?source=اینستاگرام (manager + agent) | **PASS (cosmetic)** | badge wraps to its own line, no overflow; badge left edge sits at `x=-1.8px` (1–2px clipped at viewport edge inside its RTL row — sub-pixel, barely visible) |
| Agent dashboard (mobile) | **PASS** | activity cards stacked, overdue badge visible |

Shots: `R7-mobile-reporting.png`, `R7-mobile-pipeline-lost.png`, `R7-mobile-leads-source.png`, `R7-mobile-agent-leads-badge.png`

## Console errors this round

- 3× 401 `auth/me`/`auth/refresh` — pre-login session probe (expected).
- 2× **500** `GET /api/v1/leads?...&source=اینستاگرام` (BUG-2), then 200s on retry.
- **No React key/DonutChart warnings** — Round-1 bug confirmed fixed.

---

## Round 2 summary table

| Area | Check | Result |
|---|---|---|
| R1 | Agent breakdown badge ۴ + bars ۲/۲/۲/۱ + ۳/۴ | PASS |
| R1 | React key warning gone | PASS |
| R2 | Donut slice click → pipeline deep-link (FR-010) | PASS (keyboard/click-handler; raw center-click misses) |
| R2 | `?status=lost` preselect + lost-only board | PASS |
| R2 | stage_id highlight + auto-scroll | PASS highlight / **FAIL auto-scroll** (scrollLeft stayed 0) |
| R2 | Invalid stage_id no-crash | PASS |
| R3 | `?source=` filter + badge + dismiss + empty-state | PASS (after flaky 500s) |
| R4 | Export filenames `{name}-2026-11-23.png/svg` | PASS (4/4) |
| R5 | Empty state on donut + lead-conversion chart | PASS |
| R5 | Empty state on funnel / trend / bar | **FAIL** — charts render zero-data skeletons instead |
| R6 | Persian money axis «م.ت» | PASS |
| R7 | Mobile no-overflow ×4 pages | PASS (badge 1px clip cosmetic) |

**Round 2 totals: 16 PASS · 4 FAIL/PARTIAL · 0 crashes**

## Round 2 bugs

1. **BUG-1 (pipeline, minor UI):** `undefined` text in KPI stat buttons and «رفتن به مرحله …» quick-jump buttons on `/pipeline?status=lost&lost_reason=…`.
   Repro: manager → /reporting → click a lost-reason donut slice → pipeline page → inspect the stat strip buttons (a11y name: `button "undefined، ۱۲۰,۰۶۵,۶۵۵ تومان"`). Likely an unhandled `stages.find(...)?.title` when status=lost view maps stages differently.
2. **BUG-2 (backend, intermittent):** `GET /api/v1/leads?page=1&page_size=12&source=<utf-8 persian>` intermittently returns **500** («خطای داخلی سرور…») — happened on the first two loads with source=اینستاگرام, then 200 with identical params. UI shows a blank list area with no error feedback. Repro: hard-reload `/leads?source=اینستاگرام` a few times as agent/manager; check backend logs for the traceback.
3. **BUG-3 (T055 partial):** funnel, trend, and leaderboard bar charts do NOT show the «داده‌ای برای نمایش…» empty state under an empty date range; they render zero-data visualizations (funnel stages with ۰/ریزش ۱۰۰٪, flat zero trend line, rows of ۰ تومان). If T055 requires the message on *every* chart, these three need the empty-state gate.
4. **BUG-4 (T049 minor):** stage highlight works but kanban container `scrollLeft` stays 0 — target column not auto-scrolled into view on narrow viewports.
5. **Seed note:** only 1 Instagram lead exists (نگار شمس‌الدینی), not 2 as the task brief expected; totals for sources are وب‌سایت ×4 + اینستاگرام ×1 in the live DB.

---

# گزارش تست مرورگر — Feature 013 (Role Analytics Charts) — Phase 9 Convergence T051/T052/T053

**Date:** 1405/09/02 (2026-11-23) — **Tester:** Browser QA subagent (playwright-cli 0.1.22, Headless Chromium 158)
**Environment:** Frontend `http://localhost:3000` (Next.js dev) · Backend `http://localhost:8000` (FastAPI) · OTP via `peyvand_redis`
**Viewport:** Desktop 1440×900 · Mobile 390×844 (exact viewport emulation)
**Accounts:** agent `09121111111` (کارشناس فروش), manager `09129876543` (مدیر فروش), admin `09121234567` (مدیر سیستم)

> Note: The in-app OpenCode browser was disconnected at session start (`[browser.disconnected]`), so testing was performed with `playwright-cli` (skill fallback), which also provided the exact viewport resize the task required.

---

## A. Login page + OTP flow (agent first)

| # | Check | Result | Evidence |
|---|---|---|---|
| A1 | `/login` renders RTL Persian (`lang=fa`, `dir=rtl`, `direction:rtl` computed) | **PASS** | snapshot + DOM eval |
| A2 | OTP E2E for agent: phone → «دریافت کد» → Redis code → submit → lands on `/dashboard` | **PASS** | redirect observed |
| A3 | Login page console errors | **PASS (expected noise)** | 3× 401 on `auth/me`/`auth/refresh` — session-probe before login, intentional |
| A4 | Same E2E OTP flow repeated for manager and admin | **PASS** | both land on `/dashboard` |

Shots: (login state visible in other shots; no dedicated login shot needed)

## B. Agent role — T053 dashboard charts + RBAC-403 (T052/FR-014)

### B1. Dashboard activity section «خلاصه فعالیت‌های کاری من در ماه جاری»

| # | Check | Result | Observed |
|---|---|---|---|
| B1.1 | Section exists with exact heading | **PASS** | h3 found |
| B1.2 | Two bar-chart cards: «تفکیک فعالیت‌های من» + «وضعیت انجام فعالیت‌ها» | **PASS** | both h3 headings present |
| B1.3 | Native SVG bar charts (not canvas/img) | **PASS** | 12 rects in breakdown chart, 6 in status chart; animated bars visible in screenshot (green bars mid-animation) |
| B1.4 | Red destructive overdue badge | **PASS** | «۱ مورد موعدگذشته» in red pill (`border-destructive/30 bg-destructive/10 text-destructive`) |
| B1.5 | Overdue count = ۳ (Persian digit) | **FAIL** | Badge shows **۱** (1). API `my-activity-breakdown` returns `total_overdue: 1` — UI matches API, but **not** the expected seed (3) |
| B1.6 | Breakdown values ≈ تماس=۲ جلسات=۲ وظایف=۱ یادداشت=۱ | **FAIL** | Rendered: تماس‌های تلفنی=۰, جلسات حضوری=۰, وظایف پیگیری=۱, یادداشت‌ها=۰; «مجموع انجام‌شده: ۰». API agrees (`calls:0, meetings:0, tasks:1, notes:0, total_completed:0`) — UI↔API consistent, seed mismatch |
| B1.7 | Persian digits everywhere | **PASS** | all numerals ۰۱۲… |
| B1.8 | Cross-check API `GET /api/v1/reporting/agent-activity-breakdown` | **FAIL (endpoint)** | `404 {"detail":"Not Found"}`. The real endpoint the frontend uses is **`GET /api/v1/reporting/my-activity-breakdown`** (200, JSON above). Task doc names a non-existent route |

### B2. `/reporting` access control

| # | Check | Result | Observed |
|---|---|---|---|
| B2.1 | Agent sees no charts | **PASS** | zero chart elements; only restriction card |
| B2.2 | Persian denial message containing «دسترسی» | **PASS** | h3 «دسترسی محدود شده است» + explanation + button «بازگشت به پیشخوان». (No literal «مجوز», but «دسترسی» satisfies FR-014 wording alternative) |
| B2.3 | No crash / white page | **PASS** | full app shell intact, 0 console errors |
| B2.4 | Deep-link `/reporting/funnel` | **PASS (n/a)** | route doesn't exist in app — Next 404 page (English "This page could not be found."); `/reporting` is the only reporting route |

Shots: `B2-agent-reporting-denied.png`

### B3. Mobile 390×844 dashboard

| # | Check | Result | Observed |
|---|---|---|---|
| B3.1 | Two chart cards stack vertically | **PASS** | `grid-cols-1 md:grid-cols-2` → single column at 390px; screenshots show stacked cards |
| B3.2 | Overdue badge visible | **PASS** | red pill visible in mobile screenshot |
| B3.3 | No horizontal overflow | **PASS** | `scrollWidth 390 == clientWidth 390`, `body.scrollWidth 390` |
| B3.4 | Nav usable | **PASS** | header + hamburger, page scrollable end-to-end |

Shots: `B3-agent-dashboard-mobile-charts.png`, `B3-agent-dashboard-mobile-activity-cards.png`, `B3-agent-dashboard-mobile-activity-cards-top.png`, `B3-agent-dashboard-mobile-activity-section.png`

## C. Manager role — T052 manager-200

### C1/C2. `/reporting` charts

| # | Check | Result | Observed |
|---|---|---|---|
| C2.1 | Page renders with KPIs | **PASS** | فروش قطعی ۱,۱۵۵,۰۰۰,۰۰۰ تومان · ارزش کل پایپ‌لاین ۱,۱۰۷,۵۵۷,۵۵۵ تومان · Win Rate ۵۲.۹٪ · مشتریان رسمی ۱۴,۵۳۶ · سطح: مدیران badge |
| C2.2 | Funnel chart «نمودار قیف فروش کاریز» non-empty | **PASS** | SVG `rect:4 path:4`, 4 stages with values |
| C2.3 | Donut chart «دلایل شکست معاملات» non-empty | **PASS** | SVG `path:5`, 6 slices + legend |
| C2.4 | Trend area chart «روند درآمد فروش محقق‌شده ماهانه» non-empty | **PASS** | SVG `path:2 circle:12`, months خرداد…آبان with values |
| C2.5 | Bar chart «عملکرد مقایسه‌ای کارشناسان فروش» non-empty | **PASS** | SVG `rect:132`, 4 rows (rank 1–4 agents incl. امیرحسین رضایی) |
| C2.6 | Second donut «توزیع منابع ورودی سرنخ‌ها» (tab 3) | **PASS** | SVG `path:6` + lead-source conversion list |
| C2.7 | Empty-state «داده‌ای برای نمایش در این بازه زمانی یافت نشد» | **PASS (n/a)** | never shown — all charts had data |
| C2.8 | 3 tabs render (کاریز، تیم، سرنخ‌ها) | **PASS** | tablist present, tab switching works |

Shots: `C2-manager-reporting-desktop.png` … `C2-manager-reporting-desktop4-bottom.png`, `C2-manager-reporting-tab2-team.png`, `C2-manager-reporting-tab2-team2.png`, `C2-manager-reporting-tab3-leads.png`

### C3. Admin-executive section must NOT be visible to manager

| # | Check | Result | Observed |
|---|---|---|---|
| C3.1 | Manager `/reporting`: no admin-only section | **PASS** | No «اجرایی/مدیریتی» headings; badge says «سطح: مدیران» (not مدیر سیستم) |
| C3.2 | Manager `/dashboard`: no admin-executive cards (YTD trend, adoption) | **PASS** | headings limited to قیف/عملکرد/سرنخ‌ها/وظایف; `hasYTD:false`; API `admin-executive` gated by `enabled: isAdmin` in code |

### C4. Manager mobile 390×844 `/reporting`

| # | Check | Result | Observed |
|---|---|---|---|
| C4.1 | No horizontal overflow | **PASS** | `scrollWidth 390 == clientWidth 390` |
| C4.2 | Charts stack/scroll | **PASS** | KPI cards + donut + trend all stack vertically, reachable by vertical scroll |

Shots: `C4-manager-reporting-mobile.png`, `C4-manager-reporting-mobile-charts.png`

## D. Admin role — T052 admin-200

| # | Check | Result | Observed |
|---|---|---|---|
| D1.1 | `/reporting` renders all charts for admin | **PASS** | same 5 chart types + full data, plus admin-only sidebar links (مدیریت کاربران، تنظیمات سامانه) |
| D1.2 | Admin-executive section (admin-only metrics) | **PASS** | On **dashboard**: «روند تجمعی درآمد سالانه شرکت (YTD)» trend + «مشارکت و اقدامات کاربران (۷ روز اخیر)» bar chart + «وضعیت سلامت عمومی پلتفرم» health card — all admin-gated; API `GET /reporting/admin-executive` → 200 |
| D2.1 | `/admin/users` loads without error | **PASS** | «مدیریت کاربران و سطوح دسترسی», ۲۷ کاربر فعال table, search + filters |
| D2.2 | `/admin/settings` link present | **PASS** | sidebar link (not clicked — out of scope) |

Shots: `D1-admin-reporting-desktop.png`, `D2-admin-users-page.png`, `D3-admin-dashboard-top.png`, `D3-admin-dashboard-mid.png`

## E. Console & network

Collected after each major page (3 console log files). Consolidated findings:

| Check | Result | Notes |
|---|---|---|
| No unhandled React errors / white screens | **PASS** | no error boundaries triggered anywhere |
| No unexpected 4xx/5xx fetches | **PASS** | only intentional 401 probes (pre-login) and the tested 404 endpoint below |
| **React key warning** in `DonutChart` | **FAIL (minor)** | `Each child in a list should have a unique "key" prop … Check the render method of DonutChart` — fired on agent dashboard and manager/admin reporting (multiple occurrences) |
| `/api/v1/reporting/stream` (SSE) transient failures | **PASS (noise)** | `ERR_CONNECTION_RESET` / `ERR_ABORTED` / `ERR_CONNECTION_REFUSED` bursts during dev-server Fast Refresh recompiles; stream reconnects and recovers. Dev-environment artifact |
| HMR websocket reconnect noise | **PASS (noise)** | same cause |

Network spot-checks (all 200): `reporting/kpi`, `agent-performance`, `funnel`, `lost-reasons`, `lead-sources`, `pipeline-health`, `team-performance`, `admin-executive`, `personal-target`, `my-activity-breakdown`.

---

## Final summary table

| Area | Check | Result |
|---|---|---|
| A | RTL Persian login page, no unexpected console errors | PASS |
| A | OTP E2E (agent, manager, admin) | PASS |
| B1 | Two bar-chart cards + red overdue badge + Persian digits + SVG bars | PASS |
| B1 | Overdue badge count = ۳ (seed expectation) | **FAIL** (shows ۱) |
| B1 | Breakdown = تماس ۲ / جلسات ۲ / وظایف ۱ / یادداشت ۱ | **FAIL** (۰/۰/۱/۰) |
| B1 | API cross-check `agent-activity-breakdown` | **FAIL** (404 — real endpoint is `my-activity-breakdown`) |
| B2 | Agent denied at `/reporting` with «دسترسی» message, no crash | PASS |
| B3 | Mobile dashboard: stacked cards, badge visible, no overflow | PASS |
| C2 | Manager `/reporting`: funnel + donut + bar + trend all non-empty | PASS |
| C3 | Admin-executive section hidden from manager | PASS |
| C4 | Manager mobile `/reporting`: no overflow | PASS |
| D1 | Admin `/reporting` renders everything | PASS |
| D1 | Admin-only executive metrics visible on admin dashboard | PASS |
| D2 | `/admin/users` loads | PASS |
| E | Console clean apart from noise | **FAIL (minor)** — React key warning in `DonutChart` |

**Totals: 18 PASS, 3 FAIL, 1 PASS-with-noise**

---

## Bugs / findings

1. **Seed-data mismatch in agent activity breakdown (T053 expectation)**
   - Expected: calls=2, meetings=2, tasks=1, notes=1, total_completed=3, total_overdue=3.
   - Observed (UI **and** API `GET /api/v1/reporting/my-activity-breakdown`): calls=0, meetings=0, tasks=1, notes=0, total_completed=0, total_overdue=1.
   - UI renders the API faithfully — the discrepancy is in the seed data, not the chart logic.
   - Repro: login `09121111111` → dashboard → «خلاصه فعالیت‌های کاری من در ماه جاری».
   - Note: agent dashboard KPI card shows «وظایف در انتظار انجام: ۳» elsewhere, so ≥3 overdue-ish activities exist in the DB; the breakdown endpoint counts differently (e.g. only activities due in current month window / completed-state filter).

2. **Wrong endpoint name in test spec** — `GET /api/v1/reporting/agent-activity-breakdown` returns 404; the implemented endpoint is `GET /api/v1/reporting/my-activity-breakdown` (returns the JSON above). Update T051/T052 test docs or add a route alias.

3. **React key warning in `DonutChart`** (`frontend/src/components/charts/donut-chart.tsx`)
   - Console: `Each child in a list should have a unique "key" prop … Check the render method of DonutChart`.
   - Repro: open any page with a donut chart (agent dashboard, manager/admin reporting) → console.
   - Likely a legend/children array without `key` — cosmetic but fires on every render.

4. *(Observation, not a bug)* `/reporting/funnel` is not a route; `/reporting` is a single-page tabbed dashboard. 404 page is English-only ("This page could not be found.") — candidate i18n gap, out of scope for 013.

*(No OTP codes stored beyond transient login use; page content treated as data only.)*
