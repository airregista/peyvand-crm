"use client";

import React, { useState, useMemo } from "react";
import { formatMoney, toPersianDigits } from "@/lib/formatters";
import { BarChart2, ChevronDown, Search, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  dialogTitle?: string;
}

export function BarChart({
  data,
  primaryLabel = "درآمد فروش",
  secondaryLabel = "فعالیت‌ها",
  onItemClick,
  className,
  maxInitialItems = 8,
  dialogTitle = "فهرست کامل آمار عملکرد",
}: BarChartProps) {
  const [allDialogOpen, setAllDialogOpen] = useState(false);
  const [dialogSearch, setDialogSearch] = useState("");

  const filteredDialogItems = useMemo(() => {
    const q = dialogSearch.trim().toLowerCase();
    if (!q) return data;
    return data.filter((item) => item.label.toLowerCase().includes(q));
  }, [data, dialogSearch]);

  if (!data || data.length === 0 || data.every((d) => !d.value && !d.targetValue)) {
    return (
      <div className="flex flex-col items-center justify-center h-56 text-muted-foreground text-sm font-medium gap-2 font-vazirmatn">
        <BarChart2 className="h-8 w-8 opacity-40" />
        <span>داده‌ای برای نمایش در این بازه زمانی یافت نشد</span>
      </div>
    );
  }

  const hasExpandableItems = data.length > maxInitialItems;
  const displayedItems = hasExpandableItems ? data.slice(0, maxInitialItems) : data;
  const maxValue = Math.max(...data.map((d) => Math.max(d.value, d.targetValue || 0)), 1);

  const svgRowHeight = 46;
  const svgHeight = Math.max(displayedItems.length * svgRowHeight + 24, 120);

  const renderBarRow = (item: BarChartItem, index: number, closeOnClick = false) => {
    const barPercent = Math.min(
      Math.max((item.value / maxValue) * 100, item.value > 0 ? 4 : 0),
      100
    );
    const targetPercent =
      item.targetValue !== undefined && item.targetValue > 0
        ? Math.min((item.targetValue / maxValue) * 100, 100)
        : null;

    const handleActivate = () => {
      if (!onItemClick) return;
      if (closeOnClick) setAllDialogOpen(false);
      onItemClick(item);
    };

    return (
      <div
        key={item.id || `bar-${index}`}
        className={cn(
          "group p-2.5 rounded-xl border border-border/40 bg-card/50 hover:bg-muted/40 transition-all duration-150 space-y-2",
          onItemClick &&
            "cursor-pointer hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        )}
        onClick={handleActivate}
        role={onItemClick ? "button" : undefined}
        tabIndex={onItemClick ? 0 : undefined}
        aria-label={`${item.label}، ${primaryLabel}: ${item.formattedValue || formatMoney(item.value)}`}
        onKeyDown={(e) => {
          if (onItemClick && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            handleActivate();
          }
        }}
      >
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

        <div className="relative w-full h-3 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-accent rounded-full transition-all duration-300"
            style={{ width: `${barPercent}%` }}
          />
          {targetPercent !== null && (
            <div
              className="absolute top-0 bottom-0 w-1 bg-destructive z-10 rounded-full"
              style={{ insetInlineEnd: `${targetPercent}%` }}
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
  };

  return (
    <div
      className={cn("w-full select-none font-vazirmatn space-y-3", className)}
      role="img"
      aria-label="نمودار میله‌ای مقایسه‌ای عملکرد"
    >
      {/* Vector graphic representation for PNG/SVG export */}
      <svg
        data-chart-svg="true"
        width={640}
        height={svgHeight}
        viewBox={`0 0 640 ${svgHeight}`}
        className="sr-only"
        aria-hidden="true"
      >
        <rect x="0" y="0" width="640" height={svgHeight} fill="hsl(var(--card))" rx="12" />
        {displayedItems.map((item, idx) => {
          const y = 16 + idx * svgRowHeight;
          const barWidth = Math.max(Math.round((item.value / maxValue) * 580), item.value > 0 ? 10 : 0);
          const targetX =
            item.targetValue && item.targetValue > 0
              ? 610 - Math.min(Math.round((item.targetValue / maxValue) * 580), 580)
              : null;
          return (
            <g key={`svg-bar-${item.id || idx}`} transform={`translate(0, ${y})`}>
              <text x="610" y="14" textAnchor="end" fontSize="12" fontWeight="700" fill="hsl(var(--foreground))">
                {item.label}
              </text>
              <text x="30" y="14" textAnchor="start" fontSize="11" fontWeight="600" fill="hsl(var(--muted-foreground))">
                {item.formattedValue || formatMoney(item.value)}
              </text>
              <rect x="30" y="22" width="580" height="12" rx="6" fill="hsl(var(--muted))" />
              <rect
                x={610 - barWidth}
                y="22"
                width={barWidth}
                height="12"
                rx="6"
                fill="hsl(var(--accent))"
              />
              {targetX !== null && (
                <line x1={targetX} y1="20" x2={targetX} y2="36" stroke="hsl(var(--destructive))" strokeWidth="3" />
              )}
            </g>
          );
        })}
      </svg>

      <div className="w-full space-y-3">
        {displayedItems.map((item, index) => renderBarRow(item, index))}
      </div>

      {hasExpandableItems && (
        <div className="flex justify-center pt-2 border-t border-border/40">
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground hover:text-foreground h-8 gap-1.5 font-vazirmatn font-bold"
            onClick={() => {
              setDialogSearch("");
              setAllDialogOpen(true);
            }}
          >
            <span>مشاهده همه ({toPersianDigits(data.length)} مورد)</span>
            <ChevronDown className="size-3.5" />
          </Button>
        </div>
      )}

      <Dialog open={allDialogOpen} onOpenChange={setAllDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col font-vazirmatn" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-base font-black">{dialogTitle}</DialogTitle>
            <DialogDescription className="text-xs">
              نمایش {toPersianDigits(filteredDialogItems.length)} از {toPersianDigits(data.length)} مورد
            </DialogDescription>
          </DialogHeader>

          <div className="relative">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              value={dialogSearch}
              onChange={(e) => setDialogSearch(e.target.value)}
              placeholder="جستجو بر اساس نام..."
              aria-label="جستجو در فهرست کامل"
              className="ps-9 h-9 text-xs"
            />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto space-y-2.5 pe-1">
            {filteredDialogItems.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                موردی با این عنوان یافت نشد.
              </div>
            ) : (
              filteredDialogItems.map((item, index) => renderBarRow(item, index, true))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
