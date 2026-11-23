"use client";

import React from "react";
import { toPersianDigits } from "@/lib/formatters";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface SegmentedSlice {
  /** Unique key identifier (e.g. status code "new", stage id "stage-1") */
  key: string;
  /** Localized Persian title displayed in tooltip and badge */
  label: string;
  /** Absolute count of entities belonging to this slice */
  count: number;
  /** Percentage of the total (0 to 100). Auto-calculated if omitted */
  percentage?: number;
  /** Semantic color token, e.g. "hsl(var(--primary))" or Tailwind color class */
  color: string;
  /** Optional secondary subtitle or monetary value (e.g. "۱۲,۵۰۰,۰۰۰ تومان") */
  formattedValue?: string;
}

export interface SegmentedMetricsBarProps {
  /** Primary title of the bar */
  title: string;
  /** Subtitle explanation below the title */
  subtitle?: string;
  /** Lucide icon component rendered in the leading header badge */
  icon: React.ComponentType<{ className?: string }>;
  /** Total count of all aggregated entities */
  totalCount: number;
  /** Suffix for total count badge (e.g. "سرنخ", "معامله") */
  totalLabel?: string;
  /** Slices forming the segmented track */
  slices: SegmentedSlice[];
  /** Key of currently active/filtered slice */
  activeSliceKey?: string | null;
  /** Callback fired when a slice or badge is clicked to toggle filter */
  onSliceSelect?: (sliceKey: string) => void;
  /** Secondary breakdown summary chips displayed on the header right */
  summaryChips?: Array<{
    label: string;
    value: string | number;
    variant?: "default" | "secondary" | "outline" | "destructive" | "accent";
  }>;
  /** Additional container styling */
  className?: string;
}

export function SegmentedMetricsBar({
  title,
  subtitle,
  icon: Icon,
  totalCount,
  totalLabel = "مورد",
  slices,
  activeSliceKey,
  onSliceSelect,
  summaryChips = [],
  className,
}: SegmentedMetricsBarProps) {
  if (!slices || slices.length === 0) {
    return null;
  }

  // Calculate slice percentages if not provided
  const totalVolume = slices.reduce((acc, s) => acc + (s.count || 0), 0);
  const resolvedSlices = slices.map((s) => {
    const pct =
      s.percentage !== undefined
        ? s.percentage
        : totalVolume > 0
        ? (s.count / totalVolume) * 100
        : 0;
    return {
      ...s,
      percentage: pct,
    };
  });

  return (
    <div
      className={cn(
        "p-4 rounded-3xl bg-card border border-border space-y-3 font-vazirmatn select-none",
        className
      )}
      role="region"
      aria-label={title}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Icon className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-foreground">{title}</span>
              <Badge variant="outline" className="text-[10px] font-bold py-0">
                {toPersianDigits(totalCount)} {totalLabel}
              </Badge>
            </div>
            {subtitle && (
              <span className="text-[11px] text-muted-foreground">{subtitle}</span>
            )}
          </div>
        </div>

        {/* Summary Chips */}
        {summaryChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
            {summaryChips.map((chip, idx) => {
              if (chip.variant === "destructive") {
                return (
                  <div
                    key={idx}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-destructive/10 text-destructive text-xs font-bold"
                  >
                    <span>
                      {chip.label}{chip.value ? `: ${toPersianDigits(chip.value)}` : ""}
                    </span>
                  </div>
                );
              }
              return (
                <Badge
                  key={idx}
                  variant={chip.variant === "accent" ? "default" : chip.variant || "secondary"}
                  className="text-[10px] py-0 font-medium"
                >
                  {chip.label}: {toPersianDigits(chip.value)}
                </Badge>
              );
            })}
          </div>
        )}
      </div>

      {/* Segmented Track */}
      <div className="w-full h-3 rounded-full bg-muted overflow-hidden flex">
        {resolvedSlices.map((slice) => {
          if ((slice.percentage || 0) <= 0) return null;
          const isActive = activeSliceKey === slice.key;

          return (
            <div
              key={slice.key}
              onClick={() => onSliceSelect?.(slice.key)}
              style={{
                width: `${Math.max(slice.percentage || 0, 2)}%`,
                backgroundColor: slice.color,
              }}
              title={`${slice.label}: ${slice.formattedValue || `${toPersianDigits(slice.count)} ${totalLabel}`} (${toPersianDigits(Math.round(slice.percentage || 0))}٪)`}
              className={cn(
                "h-full cursor-pointer hover:opacity-85 transition-opacity",
                isActive && "ring-2 ring-primary ring-offset-1 z-10"
              )}
              role="button"
              tabIndex={0}
              aria-label={`${slice.label}، ${toPersianDigits(slice.count)} ${totalLabel}`}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  onSliceSelect?.(slice.key);
                }
              }}
            />
          );
        })}
      </div>

      {/* Legend Pills */}
      <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
        {resolvedSlices.map((slice) => {
          const isActive = activeSliceKey === slice.key;

          return (
            <div
              key={slice.key}
              onClick={() => onSliceSelect?.(slice.key)}
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-muted/40 hover:bg-muted/80 cursor-pointer transition-colors border border-border/40",
                isActive && "border-primary bg-primary/10 text-primary font-black"
              )}
              role="button"
              tabIndex={0}
              aria-label={`فیلتر بر اساس ${slice.label}`}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  onSliceSelect?.(slice.key);
                }
              }}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: slice.color }}
              />
              <span className="font-bold text-foreground">{slice.label}</span>
              <span className="text-muted-foreground text-[10px]">
                ({slice.formattedValue || toPersianDigits(slice.count)}
                {slice.percentage !== undefined && !slice.formattedValue && ` - ${toPersianDigits(Math.round(slice.percentage))}٪`})
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
