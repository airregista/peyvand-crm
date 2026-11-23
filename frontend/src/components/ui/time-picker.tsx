"use client";

import * as React from "react";
import { Clock, ChevronDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { toPersianDigits, toAsciiDigits } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface TimePickerProps {
  value?: string; // Format: "HH:mm" (e.g. "14:00")
  onChange: (time: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  id?: string;
}

const PRESETS = [
  { label: "۰۹:۰۰ (صبح)", time: "09:00" },
  { label: "۱۲:۰۰ (ظهر)", time: "12:00" },
  { label: "۱۴:۰۰ (بعدازظهر)", time: "14:00" },
  { label: "۱۶:۳۰ (عصر)", time: "16:30" },
  { label: "۱۸:۰۰ (پایان کار)", time: "18:00" },
];

const HOURS = Array.from({ length: 24 }, (_, i) => i.toString().padStart(2, "0"));
const MINUTES = ["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"];

function parseTime(val?: string): { hour: string; minute: string } {
  if (!val || typeof val !== "string") {
    return { hour: "14", minute: "00" };
  }
  const clean = toAsciiDigits(val.trim());
  const match = clean.match(/^(\d{1,2}):(\d{1,2})$/);
  if (!match) {
    return { hour: "14", minute: "00" };
  }
  let h = parseInt(match[1], 10);
  let m = parseInt(match[2], 10);
  if (isNaN(h) || h < 0 || h > 23) h = 14;
  if (isNaN(m) || m < 0 || m > 59) m = 0;
  return {
    hour: h.toString().padStart(2, "0"),
    minute: m.toString().padStart(2, "0"),
  };
}

export function TimePicker({
  value = "14:00",
  onChange,
  placeholder = "انتخاب ساعت...",
  className,
  disabled = false,
  id,
}: TimePickerProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const hourListRef = React.useRef<HTMLDivElement>(null);
  const minuteListRef = React.useRef<HTMLDivElement>(null);

  const { hour, minute } = React.useMemo(() => parseTime(value), [value]);
  const [manualInput, setManualInput] = React.useState(`${hour}:${minute}`);

  React.useEffect(() => {
    setManualInput(`${hour}:${minute}`);
  }, [hour, minute]);

  // Click outside listener
  React.useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Scroll active items into view when opened
  React.useEffect(() => {
    if (isOpen) {
      const activeHourEl = hourListRef.current?.querySelector('[data-active="true"]');
      if (activeHourEl && typeof activeHourEl.scrollIntoView === "function") {
        activeHourEl.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      const activeMinEl = minuteListRef.current?.querySelector('[data-active="true"]');
      if (activeMinEl && typeof activeMinEl.scrollIntoView === "function") {
        activeMinEl.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    }
  }, [isOpen]);

  const handleSelectHour = (newHour: string) => {
    onChange(`${newHour}:${minute}`);
  };

  const handleSelectMinute = (newMinute: string) => {
    onChange(`${hour}:${newMinute}`);
  };

  const handleSelectPreset = (presetTime: string) => {
    onChange(presetTime);
    setIsOpen(false);
  };

  const handleManualApply = () => {
    const parsed = parseTime(manualInput);
    onChange(`${parsed.hour}:${parsed.minute}`);
  };

  const displayString = value ? toPersianDigits(`${hour}:${minute}`) : placeholder;

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Trigger Button */}
      <Button
        id={id}
        variant="outline"
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "w-full justify-between text-start font-normal h-10 px-3 rounded-xl border-input bg-card hover:bg-muted/50 transition-all",
          !value && "text-muted-foreground",
          isOpen && "ring-2 ring-primary/20 border-primary",
          className
        )}
      >
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
          <span className="text-xs font-bold text-foreground">
            {displayString}
          </span>
        </div>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 shrink-0",
            isOpen && "rotate-180"
          )}
        />
      </Button>

      {/* Popover Content */}
      {isOpen && (
        <div className="absolute top-full start-0 mt-2 z-50 w-72 p-3.5 rounded-2xl border border-border bg-card shadow-2xl space-y-3 animate-in fade-in-0 zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between pb-2 border-b border-border/60">
            <div className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-primary" />
              <span className="text-xs font-bold text-foreground">تنظیم ساعت فعالیت</span>
            </div>
            <span className="text-xs font-black text-primary bg-primary/10 px-2 py-0.5 rounded-md">
              {toPersianDigits(`${hour}:${minute}`)}
            </span>
          </div>

          {/* Quick Presets */}
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-muted-foreground">پیش‌فرض‌های متداول:</span>
            <div className="flex flex-wrap gap-1">
              {PRESETS.map((p) => {
                const isSelected = value === p.time;
                return (
                  <Button
                    key={p.time}
                    type="button"
                    variant={isSelected ? "default" : "secondary"}
                    size="sm"
                    onClick={() => handleSelectPreset(p.time)}
                    className={cn(
                      "text-[10px] h-6 px-2 rounded-lg font-bold",
                      isSelected
                        ? "bg-primary text-primary-foreground font-black shadow-xs"
                        : "bg-muted text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {p.label}
                  </Button>
                );
              })}
            </div>
          </div>

          {/* Two-Column Hour & Minute Scroll Lists */}
          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border/60">
            {/* Hour Column */}
            <div className="space-y-1">
              <div className="text-[11px] font-bold text-muted-foreground text-center pb-1">
                ساعت
              </div>
              <div
                ref={hourListRef}
                className="max-h-40 overflow-y-auto space-y-1 pe-1 scrollbar-thin scrollbar-thumb-muted"
              >
                {HOURS.map((h) => {
                  const isSelected = h === hour;
                  return (
                    <Button
                      key={h}
                      type="button"
                      variant={isSelected ? "default" : "ghost"}
                      size="sm"
                      data-active={isSelected ? "true" : undefined}
                      onClick={() => handleSelectHour(h)}
                      className={cn(
                        "w-full h-7 text-xs rounded-lg justify-between px-2 font-bold",
                        isSelected
                          ? "bg-primary text-primary-foreground font-black shadow-xs"
                          : "text-foreground hover:bg-muted"
                      )}
                    >
                      <span>{toPersianDigits(h)}:۰۰</span>
                      {isSelected && <Check className="h-3 w-3 shrink-0" />}
                    </Button>
                  );
                })}
              </div>
            </div>

            {/* Minute Column */}
            <div className="space-y-1">
              <div className="text-[11px] font-bold text-muted-foreground text-center pb-1">
                دقیقه
              </div>
              <div
                ref={minuteListRef}
                className="max-h-40 overflow-y-auto space-y-1 pe-1 scrollbar-thin scrollbar-thumb-muted"
              >
                {MINUTES.map((m) => {
                  const isSelected = m === minute;
                  return (
                    <Button
                      key={m}
                      type="button"
                      variant={isSelected ? "default" : "ghost"}
                      size="sm"
                      data-active={isSelected ? "true" : undefined}
                      onClick={() => handleSelectMinute(m)}
                      className={cn(
                        "w-full h-7 text-xs rounded-lg justify-between px-2 font-bold",
                        isSelected
                          ? "bg-primary text-primary-foreground font-black shadow-xs"
                          : "text-foreground hover:bg-muted"
                      )}
                    >
                      <span>{toPersianDigits(m)} دقیقه</span>
                      {isSelected && <Check className="h-3 w-3 shrink-0" />}
                    </Button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Manual Input & Action Button */}
          <div className="pt-2 border-t border-border/60 flex items-center gap-2">
            <Input
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              onBlur={handleManualApply}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleManualApply();
                  setIsOpen(false);
                }
              }}
              placeholder="مثال: ۱۴:۳۰"
              className="h-8 text-xs font-bold text-center"
              dir="ltr"
            />
            <Button
              type="button"
              size="sm"
              onClick={() => {
                handleManualApply();
                setIsOpen(false);
              }}
              className="h-8 px-3 text-xs rounded-xl font-bold shrink-0"
            >
              تأیید
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
