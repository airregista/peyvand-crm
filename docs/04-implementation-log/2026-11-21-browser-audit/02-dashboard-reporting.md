# Browser QA Audit — Dashboard & Reporting (NEW BUILD — authoritative run)

- **Date:** 2026-11-21 (session continued 2026-11-22)
- **Target:** `http://localhost:3000` (Next.js 16, RTL Persian) + `http://localhost:8000` (backend)
- **Role:** admin (`09121234567`, OTP `12345`)
- **Tools:** in-app browser (DOM/network) + playwright-cli (screenshots, viewport emulation, API fetch with auth cookies)
- **Screenshots** (same folder): `dashboard-desktop.png`, `reporting-desktop.png`, `dashboard-mobile2.png`, `reporting-mobile2.png`, `calendar-mobile.png`, `reporting-dark.png`
- **Scope note:** "3 different reports" was tested to the extent the product allows — the Reporting module is a **single page** (KPI cards + leaderboard table). No other report types exist. Adjacent data views (pipeline board, calendar, leads) were exercised as supplementary evidence.

---

## A. Functional

### A1. Dashboard widgets/KPIs render — **PASS**
- All widgets render with real data, no NaN/blank: pipeline value `۵۳۶,۰۶۵,۶۵۵ تومان`, `۱۰ فرصت`, new leads `۲۱`, open tasks `۱`, Redis/ARQ status, latest leads list (5 items with Persian badges), upcoming tasks list.
- Slow-3G reload shows a sane Persian loading state («در حال بارگذاری اطلاعات حساب کاربری...») before content — no flash of empty cards. (`check28`)
- Console: 0 errors on the session after login (only expected 401s pre-login on `/auth/me` + `/auth/refresh`).

### A2. Reporting renders — **PASS (with scope caveat)**
- Only one report page exists (`/reporting`): 4 KPI cards + 44-row agent leaderboard table. All render; table rows 77–93px tall, no clipping.
- Empty-data handling cannot be triggered on this page (no filters exist). Leads page search with gibberish shows friendly Persian empty state: «هیچ سرنخی با این شرایط یافت نشد. ثبت سرنخ اول» — pattern is sane where it exists.
- Charts: **none** in reporting (0 `<canvas>`). No crash anywhere.

### A3. KPI cross-check vs backend APIs — **PASS with 1 data-consistency bug (B/BUG-1)**
| UI location | UI value | API | API value | Match |
|---|---|---|---|---|
| Reporting «فروش قطعی (Won)» | ۱۸۵,۰۰۰,۰۰۰ / ۴ معامله | `/api/v1/reporting/kpi` | `total_won_revenue=185000000, won_deals_count=4` | ✅ |
| Reporting «نرخ موفقیت» | ۸۰٪ | kpi | `win_rate_percentage=80` | ✅ |
| Reporting «مجموع مشتریان رسمی» | ۱۴۵۳۲ | kpi | `total_customers_count=14532` | ✅ |
| Reporting «سرنخ در گردش» | ۱۷ | kpi | `active_leads_count=17` = 11 new + 6 qualified of 21 total leads | ✅ |
| Dashboard «ارزش کل پایپ‌لاین» | ۵۳۶,۰۶۵,۶۵۵ / ۱۰ فرصت | `/api/v1/deals/board` | `total_pipeline_value=536065655, total_deal_count=10` | ✅ |
| Dashboard «وظایف در انتظار» | ۱ | `/api/v1/activities?is_done=false` | 1 item | ✅ |
| Dashboard «سرنخ‌های جدید» | ۲۱ | `/api/v1/leads` | `total=21` | ✅ |
| **Reporting «ارزش پایپ‌لاین جاری»** | ۳۵۱,۰۰۲,۰۰۰ | kpi `total_pipeline_value=351002000` | vs `/deals/board` 536,065,655 | ⚠️ **same concept, two numbers** |

**BUG-1:** Dashboard says pipeline = ۵۳۶,۰۶۵,۶۵۵ (board: all 10 open deals) while Reporting says ۳۵۱,۰۰۲,۰۰۰ (kpi). The kpi figure equals stage-1 total (351,065,655) minus exactly one deal «تست ویرایش شده» (63,655) and excludes the 185M negotiation-stage deal — neither definition documented in UI. A manager comparing pages sees a 185M+ gap under near-identical labels («ارزش کل پایپ‌لاین» vs «ارزش پایپ‌لاین جاری»).

### A4. Navigation dashboard ⇄ reporting — **PASS**
- Sidebar links: `/dashboard /leads /customers /pipeline /calendar /campaigns /automations /reporting /trash` — all return HTTP 200, all render content, no error boundaries (`check22`).
- Dashboard quick links: «مشاهده پایپ‌لاین»→`/pipeline` ✅, «مشاهده همه»→`/leads` ✅, «تقویم کامل»→`/calendar` ✅, «سرنخ جدید»→`/leads` ✅; click verified lands on `/pipeline`.
- Notifications bell (badge ۱) opens Persian panel with overdue task + «انجام شد» action.

---

## B. UI/UX review

### B5. Brand & language — **PASS**
- Logo: inline SVG (`PeyvandLogo`, aria-label «لوگوی نرم‌افزار مدیریت ارتباط با مشتری پیوند») rendered 32×32 in sidebar, visible, plus wordmark in link text. Login page also shows it. Reporting has a print-only mono-black horizontal lockup (verified visible under `media: print`, hidden on screen — spec FR-010 implemented).
- Digits: KPI money/counts all Persian-formatted (`۵۳۶,۰۶۵,۶۵۵`, `۸۰٪`, `۲ معامله`). Only Latin digits found are inside imported lead *names* («علی رضایی 3107487») — user data, not UI bug.
- Status badges: all Persian («تبدیل شده», «جدید», «واجد شرایط») — **old bug "English raw status badges" FIXED**.
- Font: Vazirmatn with `rlig`/`calt` — correct Persian shaping.

### B6. RTL — **PASS**
- `dir="rtl"`, sidebar on right (`border-e`), `ps/pe` logical padding in table headers, table right-aligned, `start-0` drawer slides from right correctly.
- No text overflow/truncation found (probed all elements on dashboard & reporting: 0 overflowing). Mobile table wraps instead of clipping (`clipped:false` on all 6 columns).
- No charts exist, so chart-RTL is N/A.

### B7. Empty states — **PASS where reachable**
- Leads search no-match → friendly Persian empty state with CTA («ثبت سرنخ اول»).
- Reporting page has no filter inputs, so an empty-report state cannot occur; N/A rather than fail.

### B8. Mobile 390×844 — **PASS**
- Dashboard: `hOverflowPx=0`, 6 KPI cards stack 1-per-row, main uses full 390px.
- Reporting: `hOverflowPx=0`; 6-col table fits via wrapping (money col 61px → wraps to 2 lines; cramped but readable — see S4).
- Calendar: mobile defaults to «نمایش کارتی» card view (desktop shows month grid with «+ افزودن» cells) — **old "mobile calendar layout gap" bug effectively resolved by responsive view switch**. No overflow.
- Mobile drawer: opens/closes via «منوی ناوبری»/«بستن منو», closed on fresh load (left=390), covers content only while open, z-50. Correct behavior.
- Minor: while the drawer is open, its top area intercepts the header burger (Playwright reported pointer interception) — close button still reachable, so not a blocker; noted in S5.

### B9. Colors/contrast — **PASS with 2 minor notes**
- Active nav item: lime bg `rgb(156,221,44)` + near-black text — strong.
- Card text `rgb(19,23,32)` on white — fine. Dark mode: `rgb(243,245,247)` on `rgb(13,16,23)` — fine; theme toggle round-trips cleanly.
- ⚠️ Win-rate column text `text-success` emerald `rgb(16,183,127)` on white card ≈ **2.5:1** contrast at 12px — below WCAG AA for small text (dark mode `rgb(54,211,153)` on `rgb(21,25,35)` ≈ 7:1 is fine).
- ⚠️ Rank-1 badge amber `rgb(245,159,10)` on amber-20 bg ≈ 2.2:1.

### Old-build bugs — re-check status
| Old bug | New build |
|---|---|
| No thousands separator on reporting customer count | **STILL PRESENT** — shows `۱۴۵۳۲` (no separator; money uses `formatMoney`, counts use bare `toPersianDigits`) |
| English raw status badges on dashboard | **FIXED** (all Persian) |
| Mobile calendar layout gap | **FIXED** (card view on mobile) |
| Favicon 404 | **FIXED** — `/favicon.svg` 200 + `/app-icon.svg` 200 |
| No date-range filter in reporting (product gap) | **STILL MISSING** (see C10) |

---

## C. Feature review (product-manager eyes)

### C10. Reporting capabilities vs typical CRM
- **Date-range filter: NONE.** Zero `input[type=date]`, no selects, no quick ranges (this month/quarter). KPIs are all-time only.
- **Filter by person/team: NONE.** The leaderboard lists all 44 agents (mostly zero-data test users — needs cleanup/min-count filter); no drill-down to an agent's own numbers, no team grouping.
- **Export: NONE on reporting.** No CSV/Excel/print button in the UI — ironic because a print stylesheet + print header already exist; only `Ctrl+P` reaches them. (Leads & Customers pages *do* have «خروجی CSV», so the pattern exists in-codebase.)
- **Charts: NONE.** KPI cards + table only; no trend line, funnel, or stage-distribution chart despite `BarChart3`/`TrendingUp` icons in headers.
- **Pagination: NONE.** All 44 rows render at once — fine now, will degrade with hundreds of agents.
- Positive: role-gated (non-managers get a proper Persian «دسترسی محدود شده است» panel), leaderboard rank badges top-3, print header with date + confidentiality note.

---

## Bugs found

| # | Severity | Bug | Repro |
|---|---|---|---|
| 1 | **High (data trust)** | Pipeline KPI inconsistent between pages: dashboard ۵۳۶,۰۶۵,۶۵۵ (`/deals/board`, 10 open deals) vs reporting ۳۵۱,۰۰۲,۰۰۰ (`/reporting/kpi`); kpi value = stage-1 total minus one 63,655 deal and excludes the 185M stage-4 deal — unexplained definition gap of ~185M under near-identical labels | Login as admin → `/dashboard` note «ارزش کل پایپ‌لاین» → `/reporting` note «ارزش پایپ‌لاین جاری»; compare with `GET /api/v1/deals/board` and `/api/v1/reporting/kpi` |
| 2 | **Low** | Customer-count KPI renders `۱۴۵۳۲` without thousands separator (old-build bug, persists) | `/reporting` → card «مجموع مشتریان رسمی» |
| 3 | **Low (a11y)** | Win-rate column emerald-on-white ≈2.5:1 and rank-1 amber badge ≈2.2:1 — below AA for 12px text | `/reporting` leaderboard, light theme |
| 4 | **Low (a11y)** | Active nav link has no `aria-current="page"` (style-only highlight) | Inspect sidebar link of current route |

## Feature/UX suggestions (prioritized)

1. **[P0] Unify/annotate pipeline KPI definition** — make `/reporting/kpi.total_pipeline_value` equal `/deals/board` total or label the difference explicitly (e.g. «ارزش مراحل مذاکره‌ای»).
2. **[P0] Date-range filter in reporting** (quick ranges + custom), the single biggest gap vs any CRM reporting page; requires backend `from/to` params on kpi + agent-performance.
3. **[P1] Export CSV/Excel + visible «چاپ گزارش» button** in reporting (reuse leads-page CSV pattern; print CSS is already done).
4. **[P1] Filter leaderboard by agent/team + hide zero-activity agents** (44 rows, ~40 are test users with 0s).
5. **[P2] At least one chart** (monthly won-revenue trend or funnel by stage) to justify «داشبورد تحلیلی».
6. **[P2] Thousands separator for count-type KPIs** (`۱۴,۵۳۲`) — one-line `toPersianDigits(n.toLocaleString('fa-IR'))`.
7. **[P3] Darken `text-success`/amber tokens for light theme (AA), add `aria-current` to active nav.**
8. **[P3] Leaderboard pagination or virtualization when agent count grows.**

**Blocker for release: NO** — everything renders and navigates correctly; Bug 1 is a trust/consistency issue, not a crash.
