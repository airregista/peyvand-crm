# Quickstart & Verification Guide: Chart UX Polish & Emoji Elimination

**Branch**: `014-chart-ux-emoji-cleanup` | **Date**: 2026-11-23 | **Spec**: [spec.md](./spec.md) | **Contracts**: [chart-components-contract.md](./contracts/chart-components-contract.md)

This guide documents the concrete commands and visual validation scenarios to prove that all 10 user-flagged chart defects are resolved and that the application is 100% free of emojis.

---

## Prerequisites

1. Node.js v18+ (project uses Node v26.13.1)
2. Frontend dependencies installed:
   ```powershell
   cd "E:\AI bootcamp\PR\6\frontend"
   npm install
   ```

---

## 1. Automated Static Verification (Zero Emojis Scan)

Run the static analysis check across the frontend source code to verify that no unicode emojis exist:

```powershell
node -e "
const fs = require('fs');
const path = require('path');
const emojiRegex = /\p{Extended_Pictographic}/u;

function walk(dir) {
  let results = [];
  fs.readdirSync(dir).forEach(file => {
    const full = path.join(dir, file);
    if (['node_modules', '.next', '.git'].includes(file)) return;
    if (fs.statSync(full).isDirectory()) results = results.concat(walk(full));
    else if (['.ts', '.tsx'].some(ext => file.endsWith(ext))) results.push(full);
  });
  return results;
}

const matches = [];
walk('frontend/src').forEach(f => {
  const content = fs.readFileSync(f, 'utf8');
  content.split('\n').forEach((line, i) => {
    if (emojiRegex.test(line)) matches.push(f + ':' + (i+1) + ': ' + line.trim());
  });
});

if (matches.length > 0) {
  console.error('FAILED: Found emojis:', matches);
  process.exit(1);
} else {
  console.log('SUCCESS: Zero emojis found across frontend source code!');
}
"
```

**Expected Outcome**: `SUCCESS: Zero emojis found across frontend source code!` (Exit code 0).

---

## 2. Unit & Integration Test Suite

Execute the Vitest suite in `frontend`:

```powershell
npm --prefix frontend test
```

**Expected Outcome**: All 20 test files pass (including updated `chart-components.test.tsx` verifying clean status texts and Lucide icons).

---

## 3. Visual Verification Scenarios

### Scenario A: Sales Funnel Chart (`FunnelChart`)
1. Navigate to `http://localhost:3000/dashboard` (with sales manager or admin account).
2. Locate the "قیف فروش کاریز" chart card.
3. **Verify**:
   - In between each stage trapezoid, a centered connecting pill badge is rendered.
   - The badge contains a downward arrow icon, `تبدیل: X٪` in green and `ریزش: Y٪` in red/muted.
   - No unstyled floating red text exists.
   - Hovering over a stage displays the tooltip cleanly without obscuring the connecting pill.

### Scenario B: Comparative Bar Chart (`BarChart`)
1. In `http://localhost:3000/dashboard` or `http://localhost:3000/reporting`, locate the "عملکرد مقایسه‌ای کارشناسان فروش" chart.
2. **Verify**:
   - Each agent's name appears on the upper line, completely above the progress bar.
   - The revenue amount and activity count appear on the upper line on the left.
   - Zero text overlaps the green gradient progress bar.
   - If there are more than 8 agents, the chart displays the Top 10 with a "نمایش همه" button.
   - Clicking "نمایش همه" reveals all agents inside a smooth scroll container without squishing row height (each row ≥ 44px).

### Scenario C: Revenue Trend Area Chart (`TrendAreaChart`)
1. Locate "روند تجمعی درآمد سالانه شرکت (YTD)" on the dashboard or reporting page.
2. **Verify**:
   - The Y-axis numbers (e.g., "۱.۶ م ت", "۰ ت") have at least 15px clearance from the chart curve and dots.
   - The zero baseline line and dots do not bisect or cover the "۰ ت" label.
   - The month label "فروردین" is distinctly separated from the Y-axis tick column.

### Scenario D: Personal Goal Gauge Chart (`GaugeChart`)
1. Log in as a sales agent or view the agent target gauge on the dashboard.
2. **Verify**:
   - The status badge renders with an icon (`Target`, `Clock`, or `TrendingUp`).
   - Zero unicode emojis (no 🎯, ⏳, 🚀) are displayed.
