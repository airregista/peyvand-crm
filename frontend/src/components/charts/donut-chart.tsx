"use client";

import React, { useEffect, useRef } from "react";
import { PieChart, Pie, Cell } from "recharts";
import { formatMoney, toPersianDigits } from "@/lib/formatters";
import { BarChart2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  formattedValue?: string;
  percentage?: number;
  color?: string;
}

export interface DonutChartProps {
  data: DonutSlice[];
  centerLabel?: string;
  centerValue?: string | number;
  onSliceClick?: (slice: DonutSlice) => void;
  className?: string;
  size?: number;
}

const PALETTE = [
  "hsl(var(--accent))",
  "hsl(var(--primary))",
  "hsl(var(--info))",
  "hsl(var(--warning))",
  "hsl(var(--success))",
  "hsl(var(--secondary-foreground))",
];

export function DonutChart({
  data,
  centerLabel = "مجموع",
  centerValue,
  onSliceClick,
  className,
}: DonutChartProps) {
  const chartWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const svg = chartWrapRef.current?.querySelector("svg.recharts-surface");
    if (svg) svg.setAttribute("data-chart-svg", "true");
  });

  if (!data || data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-56 text-muted-foreground text-sm font-medium gap-2">
        <BarChart2 className="h-8 w-8 opacity-40" />
        <span>داده‌ای برای نمایش در این بازه زمانی یافت نشد</span>
      </div>
    );
  }

  const total = data.reduce((acc, curr) => acc + (curr.value || 0), 0);
  if (total <= 0) {
    return (
      <div className="flex flex-col items-center justify-center h-56 text-muted-foreground text-sm font-medium gap-2">
        <BarChart2 className="h-8 w-8 opacity-40" />
        <span>داده‌ای برای نمایش در این بازه زمانی یافت نشد</span>
      </div>
    );
  }

  const chartData = data.map((item, index) => ({
    ...item,
    color: item.color || PALETTE[index % PALETTE.length],
    percentage: Math.round((item.value / total) * 100),
  }));

  const chartConfig: ChartConfig = chartData.reduce((acc, slice) => {
    acc[slice.id || slice.label] = {
      label: slice.label,
      color: slice.color,
    };
    return acc;
  }, {} as ChartConfig);

  const displayTotal =
    centerValue !== undefined
      ? typeof centerValue === "number"
        ? formatMoney(centerValue)
        : centerValue
      : formatMoney(total);

  return (
    <div
      role="img"
      aria-label="نمودار دونات توزیع سهم‌ها"
      className={cn("w-full flex flex-col items-center justify-center select-none font-vazirmatn", className)}
    >
      <div
        ref={chartWrapRef}
        className="relative w-full max-w-[280px] aspect-square flex items-center justify-center"
      >
        <ChartContainer
          config={chartConfig}
          aspectRatio={1}
          className="w-full h-full aspect-square"
        >
          <PieChart>
            <ChartTooltip
              wrapperStyle={{ pointerEvents: "none", zIndex: 50 }}
              content={
                <ChartTooltipContent
                  formatter={(val, name) => {
                    const slice = chartData.find((s) => s.label === name || s.id === name);
                    const formatted = slice?.formattedValue || formatMoney(Number(val) || 0);
                    return `${formatted} (${toPersianDigits(slice?.percentage || 0)}٪)`;
                  }}
                />
              }
            />
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius="54%"
              outerRadius="86%"
              paddingAngle={3}
              isAnimationActive={false}
              onClick={(state) => {
                if (onSliceClick && state?.payload) {
                  onSliceClick(state.payload as DonutSlice);
                }
              }}
              cursor={onSliceClick ? "pointer" : "default"}
            >
              {chartData.map((entry, index) => (
                <Cell
                  key={`cell-${entry.id || index}`}
                  fill={entry.color}
                  stroke="hsl(var(--card))"
                  strokeWidth={2}
                />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>

        {/* Center label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
          <span className="text-[11px] text-muted-foreground font-medium">{centerLabel}</span>
          <span className="text-sm sm:text-base font-black text-foreground tracking-tight">
            {displayTotal}
          </span>
        </div>
      </div>

      {/* Legend list */}
      <div className="w-full grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-border/40 text-xs">
        {chartData.map((slice) => (
          <div
            key={slice.id}
            role={onSliceClick ? "button" : undefined}
            aria-label={`انتخاب ${slice.label}`}
            onClick={() => onSliceClick?.(slice)}
            className={cn(
              "flex items-center justify-between gap-1.5 p-1.5 rounded-lg transition-colors",
              onSliceClick && "cursor-pointer hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            )}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="size-2.5 rounded-full shrink-0"
                style={{ backgroundColor: slice.color }}
              />
              <span className="text-muted-foreground truncate" title={slice.label}>
                {slice.label}
              </span>
            </div>
            <span className="font-bold text-foreground shrink-0 text-[11px]">
              {toPersianDigits(slice.percentage || 0)}٪
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
