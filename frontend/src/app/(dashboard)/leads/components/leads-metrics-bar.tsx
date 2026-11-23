"use client";

import React from "react";
import { PieChart } from "lucide-react";
import { statusLabelMap } from "@/lib/label-maps";
import { LeadResponse } from "@/lib/types";
import {
  SegmentedMetricsBar,
  SegmentedSlice,
} from "@/components/shared/segmented-metrics-bar";

export interface LeadsMetricsBarProps {
  leads?: LeadResponse[];
  totalLeadsCount?: number;
  onStatusSelect?: (status: string) => void;
  className?: string;
}

const STATUS_SEMANTIC_COLORS: Record<string, string> = {
  new: "hsl(var(--info))",
  contacted: "hsl(var(--primary))",
  qualified: "hsl(var(--accent))",
  converted: "hsl(var(--success))",
  lost: "hsl(var(--destructive))",
};

export function LeadsMetricsBar({
  leads = [],
  totalLeadsCount,
  onStatusSelect,
  className,
}: LeadsMetricsBarProps) {
  if (!leads || leads.length === 0) {
    return null;
  }

  const total = totalLeadsCount ?? leads.length;

  // Aggregate by status
  const statusCounts: Record<string, number> = {};
  const sourceCounts: Record<string, number> = {};

  leads.forEach((lead) => {
    const st = lead.status || "new";
    statusCounts[st] = (statusCounts[st] || 0) + 1;

    if (lead.source) {
      sourceCounts[lead.source] = (sourceCounts[lead.source] || 0) + 1;
    }
  });

  const statuses = Object.keys(statusCounts);
  const sources = Object.entries(sourceCounts).slice(0, 4);

  const slices: SegmentedSlice[] = statuses.map((st) => {
    const count = statusCounts[st] || 0;
    const ratio = (count / leads.length) * 100;
    return {
      key: st,
      label: statusLabelMap[st]?.label || st,
      count,
      percentage: ratio,
      color: STATUS_SEMANTIC_COLORS[st] || "hsl(var(--muted-foreground))",
    };
  });

  const summaryChips = sources.map(([src, count]) => ({
    label: src,
    value: count,
    variant: "secondary" as const,
  }));

  return (
    <SegmentedMetricsBar
      title="توزیع وضعیت سرنخ‌های جاری"
      subtitle="نسبت پیشرفت و پاسخگویی سرنخ‌ها در قیف بازاریابی"
      icon={PieChart}
      totalCount={total}
      totalLabel="سرنخ"
      slices={slices}
      onSliceSelect={onStatusSelect}
      summaryChips={summaryChips}
      className={className}
    />
  );
}
