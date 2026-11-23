# Summary — Browser Testing spec 013-role-analytics-charts (2026-11-23)

Four rounds of live browser testing (OpenCode shared browser + playwright-cli headless Chromium, 1440×900 + 390×844), all three roles (admin/manager/agent), against the latest native-run code (backend :8000, frontend :3000, Docker Postgres+Redis). Detailed rounds below.

## Verdict: ALL PASS — feature converged and verified end-to-end

| Round | Scope | Result |
|---|---|---|
| 1 | Login/OTP all roles, RBAC 403 handling, agent dashboard, manager/admin reporting, mobile | 18 PASS / 3 FAIL |
| 2 | Deep-links (T049/T050), export filenames (T054), empty states (T055), money axis (T056) | 16 PASS / 4 FAIL → 4 bugs |
| 3 | Fix verification | 4/4 PASS (1 residual: trend) |
| 3b/3c | Trend residual → backend `monthly_trend` date-range fix | PASS |
| 4 | Full regression after backend restart | **9/9 PASS, 0 new bugs** |

## Bugs found → fixed during testing
1. **DonutChart key warning + wrong fields** — `dashboard/page.tsx` read `st.id/st.name`; board rows are `{stage:{id,title}, deal_count}`. Fixed mapping (`st.stage?.id`, `st.stage?.title`, `st.deal_count`).
2. **`undefined` literals in pipeline KPI bar** — `pipeline-metrics-bar.tsx` used `stage.name`; API emits `stage.title`. Fixed with fallback.
3. **Kanban no auto-scroll on deep-link** — `scrollIntoView(inline:center)` didn't work on the nested RTL scroller; replaced with container `scrollTo` computed centering (`window.__boardScroller`). Verified `scrollLeft=-240`, highlighted column visible.
4. **Empty-state missing on funnel/bar/trend with all-zero data** — backend returns structural zeros for an empty range; gates added in `funnel-chart.tsx`, `bar-chart.tsx`, `trend-area-chart.tsx`.
5. **Trend chart flat-zero under empty range (backend)** — `/reporting/kpi` ignored the date filter for `monthly_trend` (always trailing 6 months, violating FR-009). Now builds the series from the selected range. Test `test_manager_kpis_date_range_and_monthly_trend` updated accordingly.
6. **Data (not app):** test-seed script created 10-digit phone `0912500001` → Persian validator correctly rejected → 500 on `/leads?source=…`; 7 lead phones fixed in dev DB.

## Non-bugs / notes
- Spec names endpoint `agent-activity-breakdown`; the real route is `my-activity-breakdown` (UI already uses the right one) — spec text defect only.
- `/reporting/funnel` is not a route (reporting is one page with 3 tabs) — the 404 observed in round 1 was expected behavior.
- Hydration-mismatch warnings came from the Dark Reader browser extension, not the app.
- Dev-seed RB13 rows remain in the dev DB (marker for cleanup).

## Gates at end of session
- backend `pytest`: **227 passed**
- frontend `vitest`: **88 passed**, `typecheck` 0, `lint` 0
