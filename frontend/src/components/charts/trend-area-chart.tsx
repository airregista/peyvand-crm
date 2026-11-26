"use client";

import React, { useEffect, useRef } from "react";
import {
  AreaChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { formatMoney, toPersianDigits } from "@/lib/formatters";
import { BarChart2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

export interface TrendDataPoint {
  label: string;
  value: number;
  secondaryValue?: number;
  formattedValue?: string;
  rawDate?: string;
}

export interface TrendAreaChartProps {
  data: TrendDataPoint[];
  primaryLabel?: string;
  secondaryLabel?: string;
  ariaLabel?: string;
  onPointClick?: (point: TrendDataPoint) => void;
  className?: string;
}

export function TrendAreaChart({
  data,
  primaryLabel = "درآمد فروش",
  secondaryLabel,
  ariaLabel = "نمودار روند خطی و سطحی درآمد",
  onPointClick,
  className,
}: TrendAreaChartProps) {
  const chartWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const svg = chartWrapRef.current?.querySelector("svg.recharts-surface");
    if (svg) svg.setAttribute("data-chart-svg", "true");
  });

  if (!data || data.length === 0 || data.every((d) => !d.value && !d.secondaryValue)) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-muted-foreground text-sm font-medium gap-2">
        <BarChart2 className="h-8 w-8 opacity-40" />
        <span>داده‌ای برای نمایش در این بازه زمانی یافت نشد</span>
      </div>
    );
  }

  const chartConfig: ChartConfig = {
    value: {
      label: primaryLabel,
      color: "hsl(var(--accent))",
    },
    ...(secondaryLabel
      ? {
          secondaryValue: {
            label: secondaryLabel,
            color: "hsl(var(--info))",
          },
        }
      : {}),
  };

  const hasSecondary = data.some((d) => d.secondaryValue !== undefined && d.secondaryValue > 0);

  const formatYAxisTick = (val: number): string => {
    if (val === 0) return "۰";
    const abs = Math.abs(val);
    if (abs >= 1_000_000_000) {
      const b = (val / 1_000_000_000).toFixed(1).replace(/\.0$/, "");
      return `${toPersianDigits(b)} م.تومان`;
    }
    if (abs >= 1_000_000) {
      const m = (val / 1_000_000).toFixed(0);
      return `${toPersianDigits(m)} م.تومان`;
    }
    return toPersianDigits(val.toLocaleString("en-US"));
  };

  return (
    <div
      ref={chartWrapRef}
      role="img"
      aria-label={ariaLabel}
      className={cn("w-full h-80 sm:h-88 flex flex-col select-none font-vazirmatn", className)}
    >
      {/* Chart Legend (راهنمای نمودار) */}
      <div className="flex items-center justify-center gap-6 pb-2 text-xs font-vazirmatn">
        <div className="flex items-center gap-2">
          <span className="size-3 rounded-full bg-accent inline-block shrink-0 ring-2 ring-accent/30 shadow-sm" />
          <span className="text-foreground font-semibold">{primaryLabel}</span>
        </div>
        {hasSecondary && secondaryLabel && (
          <div className="flex items-center gap-2">
            <span className="w-5 h-1 border-t-2 border-dashed border-info inline-block shrink-0" />
            <span className="text-foreground font-semibold">{secondaryLabel}</span>
          </div>
        )}
      </div>

      <ChartContainer config={chartConfig} className="w-full flex-1 aspect-auto">
        <AreaChart
          data={data}
          margin={{ top: 16, right: 16, left: 16, bottom: 20 }}
          onClick={(state: any) => {
            if (onPointClick && state?.activePayload?.[0]?.payload) {
              onPointClick(state.activePayload[0].payload as TrendDataPoint);
            }
          }}
        >
          <defs>
            <linearGradient id="trendAreaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="hsl(var(--accent))" stopOpacity={0.35} />
              <stop offset="95%" stopColor="hsl(var(--accent))" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.25} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tickMargin={10}
            tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={85}
            tickMargin={8}
            tickFormatter={formatYAxisTick}
            tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
          />
          <ChartTooltip
            content={
              <ChartTooltipContent
                formatter={(val) => formatMoney(Number(val) || 0)}
              />
            }
          />
          <Area
            type="monotone"
            dataKey="value"
            name="value"
            stroke="hsl(var(--accent))"
            strokeWidth={2.5}
            fill="url(#trendAreaGradient)"
            dot={{ r: 4, fill: "hsl(var(--accent))", strokeWidth: 2, stroke: "hsl(var(--card))" }}
            activeDot={{ r: 6, stroke: "hsl(var(--card))", strokeWidth: 2 }}
          />
          {hasSecondary && (
            <Line
              type="monotone"
              dataKey="secondaryValue"
              name="secondaryValue"
              stroke="hsl(var(--info))"
              strokeWidth={2.5}
              strokeDasharray="4 4"
              dot={{ r: 3.5, fill: "hsl(var(--info))", strokeWidth: 1.5, stroke: "hsl(var(--card))" }}
              activeDot={{ r: 5 }}
            />
          )}
        </AreaChart>
      </ChartContainer>
    </div>
  );
}
