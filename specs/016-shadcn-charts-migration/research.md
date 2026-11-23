# Research: 016-shadcn-charts-migration

## Objective
Identify how to migrate all chart implementations (`trend-area-chart.tsx`, `bar-chart.tsx`, `donut-chart.tsx`, `funnel-chart.tsx`, `gauge-chart.tsx`) to official shadcn/ui chart components backed by `recharts`, ensuring:
1. Zero visual overlap of axes, numbers, or labels in Persian RTL.
2. Zero emojis anywhere in components or tests.
3. Clean responsive layout that prevents bars from squishing to hairlines on large datasets.
4. Seamless integration with existing data interfaces and page consumers (`dashboard` and `reporting`).

## Findings & Technical Decisions

### 1. shadcn/ui Chart Primitives
The standard shadcn/ui chart component is `@/components/ui/chart.tsx`. It provides:
- `ChartContainer`: Configures CSS variables for chart colors, provides `ResponsiveContainer`, handles dark/light modes.
- `ChartTooltip` and `ChartTooltipContent`: Formatted hover tooltip with custom label formatting, indicator styles, and RTL styling.
- `ChartLegend` and `ChartLegendContent`: Config-driven legend keys.
- `ChartConfig`: Type definition mapping each series key to `{ label: ReactNode, color?: string, icon?: ComponentType }`.

We will implement `frontend/src/components/ui/chart.tsx` conforming to the official shadcn specification.

### 2. TrendAreaChart Migration
- **Current problem**: Hand-rolled SVG path calculation where Persian Y-axis text ("ت ۳۸۱.۱۵ م") overlapped the line and X-axis month names collided.
- **shadcn/recharts solution**: Use `AreaChart` and `LineChart` inside `ChartContainer`.
  - Use `CartesianGrid` with `strokeDasharray="3 3"` and muted opacity.
  - `XAxis` with `dataKey="month"` and clean interval/padding.
  - `YAxis` with `tickFormatter` using Persian compact currency formatting (`toPersianDigits`) placed cleanly on the side with sufficient margin (`width={70}`).
  - Dual series support (`revenue` as area gradient + `target`/`cumulative` as dashed line).
  - `ChartTooltip` using `ChartTooltipContent` with Persian currency formatting.

### 3. BarChart Migration
- **Current problem**: Fixed container height (e.g. 260px) distributed across 30 users resulting in 2px thin bars and overlapping labels.
- **shadcn/recharts solution**:
  - For comparative user activity/performance: Use horizontal bars (`layout="vertical"`) with dynamic height (`Math.max(260, data.length * 44)`) inside a scrollable container (`max-h-[380px] overflow-y-auto`).
  - Use `BarChart` with `XAxis type="number"` and `YAxis type="category" dataKey="name"`.
  - Bar items display clear labels, non-overlapping target lines or values, and accessible tooltips.

### 4. DonutChart Migration
- **shadcn/recharts solution**:
  - Use `PieChart` and `Pie` inside `ChartContainer`.
  - Inner and outer radii (`innerRadius={60}`, `outerRadius={90}`).
  - `Cell` components colored with shadcn chart color tokens (`hsl(var(--chart-1))` or theme accents).
  - Center label for total count/value with Persian formatting.
  - Clean legend with stage names and percentage breakdown.

### 5. FunnelChart Redesign
- **Current problem**: Slanted trapezoid SVG with dark-green gradients where stage texts ("تماس و کشف نیاز (۱۳)") collided with dark backgrounds, and drop-off text ("ریزش: ۲۴٪") in red clashed or ran off the right edge.
- **shadcn solution**:
  - Implement a stepped stage funnel or bar funnel: Clean, high-contrast horizontal stage cards or stepped bars with decreasing widths.
  - Each stage displays:
    - Stage name and count badge (`Badge variant="secondary"`).
    - Total deal value in Persian Tomans.
    - Between stages: A clean transition connector pill showing conversion rate and drop-off rate (`Badge` with `TrendingDown` / `ArrowDown` Lucide icon) in a dedicated, high-contrast, non-overlapping section.
    - Zero emojis; 100% Lucide icons (`Filter`, `Users`, `TrendingDown`, `CheckCircle2`).

### 6. GaugeChart Modernization
- **Current problem**: Used raw emoji (`⏳`) in status badges.
- **shadcn solution**:
  - High-contrast SVG arc or shadcn progress with Lucide icons (`Zap`, `AlertCircle`, `CheckCircle2`, `Clock`, `Target`).
  - Zero raw emojis anywhere.
  - Clean percentage label in Persian digits.

### 7. Verification Strategy
- Run `node frontend/scripts/scan-emojis.js` to assert 0 emojis.
- Run `npm --prefix frontend test` to ensure all chart and UI tests pass.
- Run `npm --prefix frontend run typecheck` and `npm --prefix frontend run lint`.
