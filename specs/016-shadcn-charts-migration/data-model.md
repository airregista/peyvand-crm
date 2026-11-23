# Data Model & Interfaces: 016-shadcn-charts-migration

## Core Chart Types

```typescript
// ChartConfig definition adhering to shadcn/ui
export type ChartConfig = {
  [k in string]: {
    label?: React.ReactNode;
    icon?: React.ComponentType;
  } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: Record<"light" | "dark", string> }
  );
};

// Trend Data Point
export interface TrendDataPoint {
  month: string;
  actual: number;
  target?: number;
  cumulative?: number;
}

// Bar Chart Item
export interface BarChartItem {
  id: string;
  label: string;
  value: number;
  target?: number;
  category?: string;
  avatar?: string;
}

// Funnel Stage
export interface FunnelStage {
  id: string;
  name: string;
  count: number;
  value: number;
  dropRate?: number;
  conversionRate?: number;
}

// Donut Slice
export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color?: string;
  percentage?: number;
}

// Gauge Chart Props
export interface GaugeChartProps {
  current: number;
  target: number;
  title?: string;
  subtitle?: string;
  formatAsCurrency?: boolean;
}
```
