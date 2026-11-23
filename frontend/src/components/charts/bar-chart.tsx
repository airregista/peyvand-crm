"use client";

import React, { useState } from "react";
import { formatMoney, toPersianDigits } from "@/lib/formatters";
import { BarChart2, ChevronDown, ChevronUp, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface BarChartItem {
  id: string;
  label: string;
  value: number;
  secondaryValue?: number;
  targetValue?: number;
  formattedValue?: string;
  subLabel?: string;
}

export interface BarChartProps {
  data: BarChartItem[];
  primaryLabel?: string;
  secondaryLabel?: string;
  onItemClick?: (item: BarChartItem) => void;
  className?: string;
  maxInitialItems?: number;
}

export function BarChart({
  data,
  primaryLabel = "درآمد فروش",
  secondaryLabel = "فعالیت‌ها",
  onItemClick,
  className,
  maxInitialItems = 8,
}: BarChartProps) {
  const [showAll, setShowAll] = useState(false);

  if (!data || data.length === 0 || data.every((d) => !d.value && !d.targetValue)) {
    return (
      <div className="flex flex-col items-center justify-center h-56 text-muted-foreground text-sm font-medium gap-2 font-vazirmatn">
        <BarChart2 className="h-8 w-8 opacity-40" />
        <span>داده‌ای برای نمایش در این بازه زمانی یافت نشد</span>
      </div>
    );
  }

  const hasExpandableItems = data.length > maxInitialItems;
  const displayedItems = showAll || !hasExpandableItems ? data : data.slice(0, maxInitialItems);
  const maxValue = Math.max(...displayedItems.map((d) => Math.max(d.value, d.targetValue || 0)), 1);

  return (
    <div
      className={cn("w-full select-none font-vazirmatn space-y-3", className)}
      role="img"
      aria-label="نمودار میله‌ای مقایسه‌ای عملکرد"
    >
      <div
        className={cn(
          "w-full space-y-3 transition-all duration-200",
          showAll && displayedItems.length > 6 && "max-h-[380px] overflow-y-auto pe-1.5"
        )}
      >
        {displayedItems.map((item, index) => {
          const barPercent = Math.min(
            Math.max((item.value / maxValue) * 100, item.value > 0 ? 4 : 0),
            100
          );
          const targetPercent =
            item.targetValue !== undefined && item.targetValue > 0
              ? Math.min((item.targetValue / maxValue) * 100, 100)
              : null;

          return (
            <div
              key={item.id || `bar-${index}`}
              className={cn(
                "group p-2.5 rounded-xl border border-border/40 bg-card/50 hover:bg-muted/40 transition-all duration-150 space-y-2",
                onItemClick && "cursor-pointer hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              )}
              onClick={() => onItemClick?.(item)}
              role={onItemClick ? "button" : undefined}
              tabIndex={onItemClick ? 0 : undefined}
              aria-label={`${item.label}، ${primaryLabel}: ${item.formattedValue || formatMoney(item.value)}`}
              onKeyDown={(e) => {
                if (onItemClick && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  onItemClick(item);
                }
              }}
            >
              {/* Header row: Label + Values */}
              <div className="flex items-center justify-between text-xs font-vazirmatn gap-2">
                <span className="font-bold text-foreground truncate max-w-[55%]" title={item.label}>
                  {item.label}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold text-foreground">
                    {item.formattedValue || formatMoney(item.value)}
                  </span>
                  {item.secondaryValue !== undefined && (
                    <Badge variant="outline" className="text-[10px] font-normal py-0 h-5 px-1.5">
                      {toPersianDigits(item.secondaryValue)} {secondaryLabel}
                    </Badge>
                  )}
                </div>
              </div>

              {/* Progress Track: Clear, visible, high-contrast bar */}
              <div className="relative w-full h-3 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent rounded-full transition-all duration-300"
                  style={{ width: `${barPercent}%` }}
                />
                {targetPercent !== null && (
                  <div
                    className="absolute top-0 bottom-0 w-1 bg-destructive z-10 rounded-full"
                    style={{ right: `${targetPercent}%` }}
                    title={`سهمیه: ${formatMoney(item.targetValue!)}`}
                  />
                )}
              </div>

              {item.targetValue !== undefined && item.targetValue > 0 && (
                <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-0.5">
                  <span className="flex items-center gap-1">
                    <Target className="size-3 text-destructive" />
                    <span>سهمیه هدف: {formatMoney(item.targetValue)}</span>
                  </span>
                  <span>
                    تحقق: {toPersianDigits(Math.round((item.value / item.targetValue) * 100))}%
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {hasExpandableItems && (
        <div className="flex justify-center pt-2 border-t border-border/40">
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground hover:text-foreground h-8 gap-1.5 font-vazirmatn font-bold"
            onClick={() => setShowAll((prev) => !prev)}
          >
            <span>
              {showAll
                ? `نمایش کمتر (${toPersianDigits(maxInitialItems)} مورد برتر)`
                : `مشاهده همه (${toPersianDigits(data.length)} مورد)`}
            </span>
            {showAll ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </Button>
        </div>
      )}
    </div>
  );
}
