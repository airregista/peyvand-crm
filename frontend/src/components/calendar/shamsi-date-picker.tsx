"use client";

import * as React from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { jalaliDayInfo, toPersianDigits } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export interface ShamsiDatePickerProps {
  value?: Date | string | null;
  onChange: (date: Date) => void;
  label?: string;
  placeholder?: string;
  className?: string;
}

const WEEK_DAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

/**
 * Steps a Date by exactly 1 Jalali month (direction: 1 for next, -1 for prev),
 * clamping the day to the maximum valid days of the target Jalali month (T021).
 */
export function stepJalaliMonth(d: Date, direction: 1 | -1): Date {
  const current = new Date(d);
  current.setHours(12, 0, 0, 0);
  const info = jalaliDayInfo(current);

  // 1. Walk back to the 1st day of the current Jalali month
  const first = new Date(current);
  first.setDate(first.getDate() - (info.day - 1));
  while (jalaliDayInfo(first).day !== 1 || jalaliDayInfo(first).month !== info.month) {
    first.setDate(first.getDate() - 1);
  }

  // 2. Jump into the target month
  const targetCandidate = new Date(first);
  if (direction > 0) {
    targetCandidate.setDate(targetCandidate.getDate() + 32);
  } else {
    targetCandidate.setDate(targetCandidate.getDate() - 1);
  }

  // 3. Find the 1st day of the target month
  const targetInfo = jalaliDayInfo(targetCandidate);
  const targetFirst = new Date(targetCandidate);
  targetFirst.setDate(targetFirst.getDate() - (targetInfo.day - 1));
  while (jalaliDayInfo(targetFirst).day !== 1 || jalaliDayInfo(targetFirst).month !== targetInfo.month) {
    targetFirst.setDate(targetFirst.getDate() - 1);
  }

  // 4. Find the last day of the target month to determine max days
  const targetLast = new Date(targetFirst);
  targetLast.setDate(targetLast.getDate() + 32);
  while (jalaliDayInfo(targetLast).month !== targetInfo.month) {
    targetLast.setDate(targetLast.getDate() - 1);
  }
  const maxDays = jalaliDayInfo(targetLast).day;

  // 5. Clamp current day to target month's maximum days
  const clampedDay = Math.min(info.day, maxDays);
  const result = new Date(targetFirst);
  result.setDate(targetFirst.getDate() + (clampedDay - 1));
  return result;
}

export function ShamsiDatePicker({
  value,
  onChange,
  label,
  placeholder = "انتخاب تاریخ شمسی...",
  className,
}: ShamsiDatePickerProps) {
  const [isOpen, setIsOpen] = React.useState(false);

  const selectedDate = React.useMemo(() => {
    if (!value) return null;
    const d = typeof value === "string" ? new Date(value) : value;
    return isNaN(d.getTime()) ? null : d;
  }, [value]);

  const [viewDate, setViewDate] = React.useState<Date>(() => selectedDate || new Date());

  // Compute Jalali month grid for viewDate
  const { cells, monthTitle } = React.useMemo(() => {
    const info = jalaliDayInfo(viewDate);
    const isSameJalaliMonth = (d: Date) => {
      const i = jalaliDayInfo(d);
      return i.year === info.year && i.month === info.month;
    };

    // Find the 1st day of this Jalali month
    const first = new Date(viewDate);
    first.setHours(12, 0, 0, 0);
    while (!isSameJalaliMonth(first) || jalaliDayInfo(first).day !== 1) {
      first.setDate(first.getDate() - 1);
    }

    // Find the last day of this Jalali month
    const last = new Date(first);
    last.setDate(last.getDate() + 32);
    while (!isSameJalaliMonth(last)) {
      last.setDate(last.getDate() - 1);
    }

    // Saturday-first offset: (getDay() + 1) % 7
    const leadPad = (first.getDay() + 1) % 7;
    const dayCells: (Date | null)[] = Array.from({ length: leadPad }, () => null);

    for (let d = new Date(first); d <= last; d.setDate(d.getDate() + 1)) {
      dayCells.push(new Date(d));
    }

    while (dayCells.length % 7 !== 0) {
      dayCells.push(null);
    }

    const title = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      month: "long",
      year: "numeric",
    }).format(viewDate);

    return {
      cells: dayCells,
      monthTitle: title,
    };
  }, [viewDate]);

  const handlePrevMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setViewDate((prev) => stepJalaliMonth(prev, -1));
  };

  const handleNextMonth = (e: React.MouseEvent) => {
    e.stopPropagation();
    setViewDate((prev) => stepJalaliMonth(prev, 1));
  };

  const handleSelectDay = (dayDate: Date) => {
    onChange(dayDate);
    setIsOpen(false);
  };

  const formattedSelected = React.useMemo(() => {
    if (!selectedDate) return null;
    return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(selectedDate);
  }, [selectedDate]);

  return (
    <div className={cn("relative w-full space-y-1 font-vazirmatn", className)}>
      {label && (
        <Label className="text-xs font-bold text-foreground block">
          {label}
        </Label>
      )}

      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            className={cn(
              "w-full h-11 rounded-2xl border border-input bg-muted/40 px-3.5 py-2 text-xs font-bold text-foreground flex items-center justify-between gap-2 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring select-none",
              isOpen && "ring-2 ring-ring border-transparent"
            )}
          >
            <div className="flex items-center gap-2 min-w-0">
              <CalendarIcon className="h-4 w-4 text-muted-foreground shrink-0" />
              <span className={cn("truncate", !formattedSelected && "text-muted-foreground font-normal")}>
                {formattedSelected || placeholder}
              </span>
            </div>
            {selectedDate && (
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(new Date());
                }}
                className="text-[10px] bg-accent/20 text-accent-foreground px-2 py-0.5 rounded-full font-bold hover:bg-accent/30"
              >
                امروز
              </span>
            )}
          </Button>
        </PopoverTrigger>

        <PopoverContent
          align="start"
          className="w-72 p-4 rounded-3xl border border-border bg-card shadow-2xl space-y-3 font-vazirmatn"
        >
          {/* Month Header Navigation */}
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              size="icon"
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground"
              title="ماه قبل"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <span className="text-xs font-black text-foreground">
              {monthTitle}
            </span>
            <Button
              variant="ghost"
              size="icon"
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground"
              title="ماه بعد"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEK_DAYS.map((w, idx) => (
              <span
                key={idx}
                className={cn(
                  "text-[10px] font-black py-1 text-muted-foreground",
                  idx === 6 && "text-destructive" // Friday
                )}
              >
                {w}
              </span>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1">
            {cells.map((d, idx) => {
              if (!d) {
                return <div key={`empty-${idx}`} className="h-8 w-8" />;
              }

              const dInfo = jalaliDayInfo(d);
              const isSelected =
                selectedDate &&
                jalaliDayInfo(selectedDate).year === dInfo.year &&
                jalaliDayInfo(selectedDate).month === dInfo.month &&
                jalaliDayInfo(selectedDate).day === dInfo.day;

              const todayInfo = jalaliDayInfo(new Date());
              const isToday =
                todayInfo.year === dInfo.year &&
                todayInfo.month === dInfo.month &&
                todayInfo.day === dInfo.day;

              return (
                <Button
                  key={d.toISOString()}
                  variant="ghost"
                  size="icon"
                  type="button"
                  onClick={() => handleSelectDay(d)}
                  className={cn(
                    "h-8 w-8 rounded-xl text-xs font-bold select-none",
                    isSelected
                      ? "bg-primary text-primary-foreground font-black shadow-sm"
                      : isToday
                      ? "bg-accent/20 text-accent-foreground font-black border border-accent/40"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  {toPersianDigits(dInfo.day)}
                </Button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
