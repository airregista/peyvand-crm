# Data Model & Component Interfaces: Chart UX Polish & Emoji Elimination

**Branch**: `014-chart-ux-emoji-cleanup` | **Date**: 2026-11-23 | **Spec**: [spec.md](./spec.md)

This document formalizes the TypeScript data models, component props, and state representations for all refactored chart components and metric badges.

---

## 1. Gauge Chart Metric Badge Entities

### `GaugeChartStatus`
Enum mapping the status of sales quota attainment:
```typescript
export type GaugeStatus = "achieved" | "on_track" | "behind";
```

### `GaugeStatusConfig`
Structured icon and styling metadata for each status:
| Status | Label (Persian) | Semantic Icon | Badge Variant | Color Token |
|---|---|---|---|---|
| `achieved` | هدف محقق شد | `Target` | Default (`bg-success text-success-foreground`) | `hsl(var(--success))` |
| `behind` | نیازمند شتاب | `Clock` | `destructive` | `hsl(var(--destructive))` |
| `on_track` | در مسیر هدف | `TrendingUp` | `secondary` | `hsl(var(--primary))` |

### `GaugeChartProps`
```typescript
export interface GaugeChartProps {
  value: number;             // Realized revenue in Tomans
  target: number;            // Monthly target quota in Tomans
  percentage: number;        // Percentage achieved (0 - 100+)
  status?: GaugeStatus;      // Attainment status
  wonDealsCount?: number;    // Number of won deals
  daysRemaining?: number;    // Days remaining in the month
  currencyLabel?: string;    // Default: "تومان"
  className?: string;
  onClick?: () => void;
}
```

---

## 2. Comparative Bar Chart Entities

### `BarChartItem`
```typescript
export interface BarChartItem {
  id: string;                // Unique identifier (user_id, activity_type, etc.)
  label: string;             // Display name / title (e.g., "مدیر فروش", "تماس تلفنی")
  value: number;             // Primary numeric metric (revenue, action count)
  formattedValue?: string;   // Localized formatted string (e.g., "۵۰,۰۰۰,۰۰۰ تومان")
  secondaryValue?: number;   // Secondary metric (e.g., activities count)
  targetValue?: number;      // Target quota line indicator
  subLabel?: string;         // Optional descriptive sub-label
}
```

### `BarChartProps`
```typescript
export interface BarChartProps {
  data: BarChartItem[];
  primaryLabel?: string;     // Default: "درآمد فروش"
  secondaryLabel?: string;   // Default: "فعالیت‌ها"
  maxInitialItems?: number;  // Default: 10 (triggers Top-10 toggle if data.length > 8)
  allowToggleAll?: boolean;  // Default: true
  onItemClick?: (item: BarChartItem) => void;
  className?: string;
}
```

### `BarChartLayoutConfig`
| Field | Value | Purpose |
|---|---|---|
| `minRowHeight` | `48px` | Enforces minimum touch target and visual clarity per row |
| `maxContainerHeight`| `440px` | Maximum height of the scrollable viewport when expanded |
| `barTrackHeight` | `14px` (`h-3.5`) | Height of the horizontal progress bar track |
| `topItemsThreshold` | `8` | Item count that activates the "۱۰ نفر برتر / مشاهده همه" toggle |

---

## 3. Sales Funnel Chart Entities

### `FunnelStage`
```typescript
export interface FunnelStage {
  stage_id: string;
  stage_name: string;
  order?: number;
  deals_count: number;
  total_value: number;
  pass_through_rate: number; // Conversion rate to next stage (0-100%)
  drop_off_rate: number;     // Drop-off rate (100 - pass_through_rate)
}
```

### `FunnelChartProps`
```typescript
export interface FunnelChartProps {
  stages: FunnelStage[];
  onStageClick?: (stageId: string) => void;
  className?: string;
}
```

### `FunnelConnectorPill`
Metadata for the centered connector badge rendered in the vertical gap between consecutive stages:
```typescript
export interface FunnelConnectorPill {
  fromStageId: string;
  toStageId: string;
  yPosition: number;
  passThroughRate: number;
  dropOffRate: number;
}
```

---

## 4. Trend Area Chart Entities

### `TrendDataPoint`
```typescript
export interface TrendDataPoint {
  label: string;             // Month name (e.g. "فروردین", "اردیبهشت")
  value: number;             // Primary series value (monthly revenue)
  secondaryValue?: number;   // Optional secondary curve (e.g. cumulative revenue)
  formattedValue?: string;   // Localized string representation
  rawDate?: string;          // ISO or YYYY-MM string
}
```

### `TrendAreaChartPadding`
| Coordinate | Previous Value | New Refactored Value | Rationale |
|---|---|---|---|
| `left` | `60px` | `86px` | Ample clearance for Persian compact currency ("۷۶۴.۳ م ت") |
| `right` | `30px` | `32px` | Balances horizontal margins across 600px viewBox |
| `top` | `24px` | `24px` | Preserves vertical chart headroom |
| `bottom` | `40px` | `44px` | Clear separation between baseline zero line and month labels |
