"use client";

import React from "react";
import { formatMoney, toPersianDigits } from "@/lib/formatters";
import {
  BarChart2,
  TrendingDown,
  ArrowDown,
  Briefcase,
  DollarSign,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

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

export function FunnelChart({ stages, onStageClick, className }: FunnelChartProps) {
  if (!stages || stages.length === 0 || stages.every((s) => !s.deals_count)) {
    return (
      <div className="flex flex-col items-center justify-center h-56 text-muted-foreground text-sm font-medium gap-2 font-vazirmatn">
        <BarChart2 className="size-8 opacity-40" />
        <span>داده‌ای برای نمایش در این بازه زمانی یافت نشد</span>
      </div>
    );
  }

  const maxDeals = Math.max(...stages.map((s) => s.deals_count), 1);
  const minFunnelWidth = 72; // Smooth taper from 100% to 72% for optimal space
  const maxFunnelWidth = 100;
  const svgStageStep = 76;
  const svgHeight = Math.max(stages.length * svgStageStep + 24, 160);

  return (
    <div
      role="img"
      aria-label="نمودار قیف فروش کاریز"
      className={cn("w-full select-none font-vazirmatn space-y-2 py-2", className)}
    >
      {/* Vector funnel graphic for PNG/SVG export */}
      <svg
        data-chart-svg="true"
        width={640}
        height={svgHeight}
        viewBox={`0 0 640 ${svgHeight}`}
        className="sr-only"
        aria-hidden="true"
      >
        <rect x="0" y="0" width="640" height={svgHeight} fill="hsl(var(--card))" rx="12" />
        {stages.map((stage, index) => {
          const topRatio =
            stages.length > 1
              ? (maxFunnelWidth - (index * (maxFunnelWidth - minFunnelWidth)) / (stages.length - 1)) / 100
              : 1;
          const bottomRatio =
            stages.length > 1
              ? (maxFunnelWidth - ((index + 0.7) * (maxFunnelWidth - minFunnelWidth)) / (stages.length - 1)) / 100
              : 0.92;
          const maxW = 560;
          const topW = maxW * topRatio;
          const botW = maxW * Math.max(bottomRatio, 0.65);
          const y = 16 + index * svgStageStep;
          const h = 52;
          const cx = 320;
          const points = `${cx - topW / 2},${y} ${cx + topW / 2},${y} ${cx + botW / 2},${y + h} ${cx - botW / 2},${y + h}`;

          return (
            <g key={`svg-funnel-${stage.stage_id || index}`}>
              <polygon
                points={points}
                fill="hsl(var(--accent))"
                fillOpacity={0.18}
                stroke="hsl(var(--accent))"
                strokeWidth="2"
              />
              <text x={cx} y={y + 22} textAnchor="middle" fontSize="13" fontWeight="700" fill="hsl(var(--foreground))">
                {`${toPersianDigits(index + 1)}. ${stage.stage_name}`}
              </text>
              <text x={cx} y={y + 40} textAnchor="middle" fontSize="11" fontWeight="600" fill="hsl(var(--muted-foreground))">
                {`${toPersianDigits(stage.deals_count)} فرصت | ${formatMoney(stage.total_value)}`}
              </text>
              {index < stages.length - 1 && (
                <text x={cx} y={y + h + 16} textAnchor="middle" fontSize="10" fontWeight="600" fill="hsl(var(--muted-foreground))">
                  {`تبدیل: ${toPersianDigits(Math.round(stage.pass_through_rate))}٪`}
                  {stage.drop_off_rate > 0 ? ` | ریزش: ${toPersianDigits(Math.round(stage.drop_off_rate))}٪` : ""}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {stages.map((stage, index) => {
        const isLast = index === stages.length - 1;
        // Calculate progressive funnel width tapering down smoothly from 100% to 72%
        const funnelWidth =
          stages.length > 1
            ? maxFunnelWidth - (index * (maxFunnelWidth - minFunnelWidth)) / (stages.length - 1)
            : 100;

        const volumePercent = Math.max(Math.round((stage.deals_count / maxDeals) * 100), 15);

        return (
          <div key={stage.stage_id || `stage-${index}`} className="flex flex-col items-center w-full">
            {/* Tapered Funnel Stage Card */}
            <div
              style={{ width: `${funnelWidth}%` }}
              className="transition-all duration-300 mx-auto"
            >
              <Card
                onClick={() => onStageClick?.(stage.stage_id)}
                className={cn(
                  "p-3 rounded-2xl border-border/70 bg-card hover:bg-muted/30 shadow-sm transition-all duration-200",
                  "border-t-2 border-t-accent/80 space-y-2",
                  onStageClick &&
                    "cursor-pointer hover:border-primary/60 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                )}
                role={onStageClick ? "button" : undefined}
                tabIndex={onStageClick ? 0 : undefined}
                aria-label={`مرحله ${stage.stage_name}، ${toPersianDigits(stage.deals_count)} فرصت، ارزش ${formatMoney(stage.total_value)}`}
                onKeyDown={(e) => {
                  if (onStageClick && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    onStageClick(stage.stage_id);
                  }
                }}
              >
                {/* Stage Title row (never truncates) */}
                <div className="flex items-center gap-2">
                  <span className="flex items-center justify-center size-5 sm:size-6 rounded-full bg-primary/10 text-primary text-[11px] sm:text-xs font-bold shrink-0">
                    {toPersianDigits(index + 1)}
                  </span>
                  <span className="font-bold text-xs sm:text-sm text-foreground whitespace-normal break-words leading-tight">
                    {stage.stage_name}
                  </span>
                </div>

                {/* Metrics row: Deals Count + Value */}
                <div className="flex items-center justify-between gap-2 text-xs">
                  <Badge variant="secondary" className="text-[10px] sm:text-xs font-medium gap-1 shrink-0 px-2 py-0 h-5">
                    <Briefcase className="size-3" />
                    {toPersianDigits(stage.deals_count)} فرصت
                  </Badge>
                  <div className="flex items-center gap-1 font-bold text-foreground shrink-0 text-xs sm:text-sm">
                    <DollarSign className="size-3.5 text-accent" />
                    <span>{formatMoney(stage.total_value)}</span>
                  </div>
                </div>

                {/* Internal Volume Health Bar */}
                <div className="w-full bg-muted/80 h-2 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-accent rounded-full transition-all duration-500"
                    style={{ width: `${volumePercent}%` }}
                  />
                </div>
              </Card>
            </div>

            {/* Funnel Neck & Transition Connector */}
            {!isLast && (
              <div className="flex flex-col items-center my-1.5 w-full">
                {/* Visual angled funnel neck indicator */}
                <div className="w-6 h-2 border-x-2 border-b-2 border-border/60 rounded-b-md" />
                <div className="flex items-center justify-center gap-2 mt-1">
                  <Badge
                    variant="outline"
                    className="bg-muted/70 text-muted-foreground border-border/50 text-[10px] font-semibold gap-1 px-2 py-0.5"
                  >
                    <ArrowDown className="size-3 text-muted-foreground" />
                    <span>تبدیل: {toPersianDigits(Math.round(stage.pass_through_rate))}٪</span>
                  </Badge>
                  {stage.drop_off_rate > 0 && (
                    <Badge
                      variant="outline"
                      className="bg-destructive/10 text-destructive border-destructive/20 text-[10px] font-bold gap-1 px-2 py-0.5"
                    >
                      <TrendingDown className="size-3" />
                      <span>ریزش: {toPersianDigits(Math.round(stage.drop_off_rate))}٪</span>
                    </Badge>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
