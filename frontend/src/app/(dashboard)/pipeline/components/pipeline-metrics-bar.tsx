"use client";

import React from "react";
import { formatMoney, toPersianDigits } from "@/lib/formatters";
import { Layers } from "lucide-react";
import {
  SegmentedMetricsBar,
  SegmentedSlice,
} from "@/components/shared/segmented-metrics-bar";

export interface PipelineMetricsBarProps {
  boardData?: {
    stages?: {
      stage: {
        id: string;
        title?: string;
        name?: string;
        order?: number;
        rotten_days?: number;
      };
      deals?: {
        id: string;
        value?: number;
        is_rotten?: boolean;
        created_at?: string;
      }[];
      total_value?: number;
      deals_count?: number;
    }[];
    total_pipeline_value?: number;
    total_deal_count?: number;
  };
  onStageSelect?: (stageId: string) => void;
  className?: string;
}

const STAGE_SEMANTIC_COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--accent))",
  "hsl(var(--info))",
  "hsl(var(--warning))",
  "hsl(var(--success))",
  "hsl(var(--secondary-foreground))",
];

export function PipelineMetricsBar({
  boardData,
  onStageSelect,
  className,
}: PipelineMetricsBarProps) {
  if (!boardData || !boardData.stages || boardData.stages.length === 0) {
    return null;
  }

  // API emits stage.title; fall back to name defensively
  const stageName = (st: { stage: { title?: string; name?: string } }) =>
    st.stage.title || st.stage.name || "—";

  const stages = boardData.stages;
  const totalValue =
    boardData.total_pipeline_value ??
    stages.reduce((acc, st) => {
      const stageVal =
        st.total_value ??
        (st.deals || []).reduce((dAcc, d) => dAcc + (Number(d.value) || 0), 0);
      return acc + stageVal;
    }, 0);

  const totalDeals =
    boardData.total_deal_count ??
    stages.reduce((acc, st) => acc + (st.deals_count ?? (st.deals?.length || 0)), 0);

  // Compute rotten deals client-side from boardData
  let rottenCount = 0;
  let rottenValue = 0;

  stages.forEach((st) => {
    (st.deals || []).forEach((d) => {
      if (d.is_rotten) {
        rottenCount++;
        rottenValue += Number(d.value) || 0;
      }
    });
  });

  const slices: SegmentedSlice[] = stages.map((st, idx) => {
    const stageVal =
      st.total_value ??
      (st.deals || []).reduce((dAcc, d) => dAcc + (Number(d.value) || 0), 0);
    const dealsCount = st.deals_count ?? (st.deals?.length || 0);
    const ratio = totalValue > 0 ? (stageVal / totalValue) * 100 : 100 / stages.length;
    const stageColor = STAGE_SEMANTIC_COLORS[idx % STAGE_SEMANTIC_COLORS.length];

    return {
      key: st.stage.id,
      label: stageName(st),
      count: dealsCount,
      percentage: ratio,
      color: stageColor,
      formattedValue: formatMoney(stageVal),
    };
  });

  const summaryChips = rottenCount > 0
    ? [
        {
          label: `${toPersianDigits(rottenCount)} معامله راکد (${formatMoney(rottenValue)})`,
          value: "",
          variant: "destructive" as const,
        },
      ]
    : [];

  return (
    <SegmentedMetricsBar
      title="توزیع ارزش مالی در مراحل کاریز"
      subtitle={`مجموع ارزش در جریان: ${formatMoney(totalValue)}`}
      icon={Layers}
      totalCount={totalDeals}
      totalLabel="معامله"
      slices={slices}
      onSliceSelect={onStageSelect}
      summaryChips={summaryChips}
      className={className}
    />
  );
}
