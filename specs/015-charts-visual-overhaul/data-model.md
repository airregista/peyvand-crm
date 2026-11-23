# Data Model & Contracts: Chart Visual Overhaul

**Branch**: `015-charts-visual-overhaul` | **Date**: 2026-11-23 | **Spec**: [spec.md](./spec.md)

---

## 1. BarChart Data & Props Interface

```typescript
export interface BarChartItem {
  id: string;
  label: string;             // Full name / label (e.g. "کارشناس تست یک (127376f)")
  value: number;             // Metric value (e.g. won revenue or action count)
  formattedValue?: string;   // Formatted Persian currency or count
  secondaryValue?: number;   // Optional secondary metric (e.g. activities count)
  targetValue?: number;      // Target quota in Tomans
  subLabel?: string;
}

export interface BarChartProps {
  data: BarChartItem[];
  primaryLabel?: string;
  secondaryLabel?: string;
  onItemClick?: (item: BarChartItem) => void;
  className?: string;
  maxInitialItems?: number;  // Default: 10
}
```

---

## 2. FunnelChart Data & Props Interface

```typescript
export interface FunnelStage {
  stage_id: string;
  stage_name: string;
  order?: number;
  deals_count: number;
  total_value: number;
  pass_through_rate: number;
  drop_off_rate: number;
}

export interface FunnelChartProps {
  stages: FunnelStage[];
  onStageClick?: (stageId: string) => void;
  className?: string;
}
```
