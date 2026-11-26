"use client";

import React from "react";
import { formatMoney, toPersianDigits } from "@/lib/formatters";
import { Badge } from "@/components/ui/badge";
import { Target, Clock, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

export interface GaugeChartProps {
  value: number;
  target: number;
  percentage: number;
  status?: "achieved" | "on_track" | "behind";
  wonDealsCount?: number;
  daysRemaining?: number;
  currencyLabel?: string;
  className?: string;
  onClick?: () => void;
}

export function GaugeChart({
  value,
  target,
  percentage,
  status = "on_track",
  wonDealsCount,
  daysRemaining,
  currencyLabel = "تومان",
  className,
  onClick,
}: GaugeChartProps) {
  const cx = 160;
  const cy = 130;
  const radius = 100;
  const arcLength = Math.PI * radius;

  const clampedPercentage = Math.min(Math.max(percentage || 0, 0), 100);
  const strokeOffset = arcLength * (1 - clampedPercentage / 100);

  const getStatusColor = () => {
    switch (status) {
      case "achieved":
        return "hsl(var(--success))";
      case "behind":
        return "hsl(var(--destructive))";
      case "on_track":
      default:
        return "hsl(var(--primary))";
    }
  };

  const getStatusBadge = () => {
    switch (status) {
      case "achieved":
        return (
          <Badge className="bg-success text-success-foreground font-bold inline-flex items-center gap-1.5 px-2.5 py-0.5">
            <Target className="h-3.5 w-3.5 shrink-0" />
            <span>هدف محقق شد</span>
          </Badge>
        );
      case "behind":
        return (
          <Badge variant="destructive" className="font-bold inline-flex items-center gap-1.5 px-2.5 py-0.5">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>نیازمند شتاب</span>
          </Badge>
        );
      case "on_track":
      default:
        return (
          <Badge variant="secondary" className="font-bold inline-flex items-center gap-1.5 px-2.5 py-0.5">
            <TrendingUp className="h-3.5 w-3.5 shrink-0" />
            <span>در مسیر هدف</span>
          </Badge>
        );
    }
  };

  const statusColor = getStatusColor();

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center p-4 select-none",
        onClick && "cursor-pointer",
        className
      )}
      onClick={onClick}
      role="img"
      aria-label={`نمودار گیج پیشرفت هدف فروش، ${toPersianDigits(Math.round(percentage))} درصد`}
    >
      <div className="relative w-full max-w-[320px] aspect-[320/200] flex items-center justify-center">
        <svg
          data-chart-svg="true"
          viewBox="0 0 320 180"
          width={320}
          height={180}
          className="w-full h-auto overflow-visible"
        >
          {/* Background Track Arc (180 degrees from left to right) */}
          <path
            d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            fill="none"
            stroke="hsl(var(--muted))"
            strokeWidth={18}
            strokeLinecap="round"
          />

          {/* Progress Arc */}
          <path
            d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            fill="none"
            stroke={statusColor}
            strokeWidth={18}
            strokeLinecap="round"
            strokeDasharray={arcLength}
            strokeDashoffset={strokeOffset}
            className="transition-all duration-500 ease-out"
          />

          {/* Target marker at 100% */}
          <circle
            cx={cx + radius}
            cy={cy}
            r={4}
            fill="hsl(var(--foreground))"
          />
        </svg>

        {/* Center Percentage & Status Display */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-8">
          <span className="text-3xl sm:text-4xl font-black text-foreground font-vazirmatn">
            {toPersianDigits(Math.round(percentage))}٪
          </span>
          <div className="mt-1">{getStatusBadge()}</div>
        </div>
      </div>

      {/* Metric Breakdown Cards */}
      <div className="grid grid-cols-2 gap-3 w-full mt-2 pt-2 border-t border-border/50 text-xs font-vazirmatn">
        <div className="p-2.5 rounded-xl bg-muted/40 border border-border/40 text-center space-y-0.5 min-h-[44px]">
          <span className="text-muted-foreground block text-[11px]">فروش محقق‌شده</span>
          <span className="font-bold text-foreground text-xs sm:text-sm block">
            {formatMoney(value, currencyLabel)}
          </span>
        </div>

        <div className="p-2.5 rounded-xl bg-muted/40 border border-border/40 text-center space-y-0.5 min-h-[44px]">
          <span className="text-muted-foreground block text-[11px]">سهمیه ماهانه (تارگت)</span>
          <span className="font-bold text-foreground text-xs sm:text-sm block">
            {formatMoney(target, currencyLabel)}
          </span>
        </div>

        {wonDealsCount !== undefined && (
          <div className="p-2 rounded-lg bg-muted/20 text-center min-h-[44px] flex flex-col justify-center">
            <span className="text-[10px] text-muted-foreground">معاملات موفق</span>
            <span className="font-bold text-foreground">
              {toPersianDigits(wonDealsCount)} معامله
            </span>
          </div>
        )}

        {daysRemaining !== undefined && (
          <div className="p-2 rounded-lg bg-muted/20 text-center min-h-[44px] flex flex-col justify-center">
            <span className="text-[10px] text-muted-foreground">فرصت باقیمانده</span>
            <span className="font-bold text-foreground">
              {toPersianDigits(daysRemaining)} روز تا پایان ماه
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
