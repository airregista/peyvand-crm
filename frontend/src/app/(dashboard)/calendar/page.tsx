"use client";

import React, { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Calendar as CalendarIcon,
  Plus,
  Clock,
  CheckCircle2,
  PhoneCall,
  Users,
  FileText,
  CheckSquare,
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Filter,
  LayoutGrid,
  List,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, getApiErrorMessage } from "@/lib/api";
import { dateKey, jalaliDayInfo, jalaliDayLabel, toPersianDigits } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/lib/use-toast";
import { ShamsiDatePicker, stepJalaliMonth } from "@/components/calendar/shamsi-date-picker";
import { ActivityDialog } from "@/components/calendar/activity-dialog";

const TYPE_FILTER_LABELS: Record<string, string> = {
  all: "تمام انواع فعالیت‌ها",
  task: "وظایف",
  call: "تماس‌ها",
  meeting: "جلسات",
  note: "یادداشت‌ها",
};

const DONE_FILTER_LABELS: Record<string, string> = {
  all: "تمام وضعیت‌ها",
  false: "در انتظار انجام",
  true: "تکمیل شده",
};

export default function CalendarPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [filterType, setFilterType] = useState<string>("");
  const [filterDone, setFilterDone] = useState<string>("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [currentMonthDate, setCurrentMonthDate] = useState<Date>(() => new Date());
  const [selectedActivity, setSelectedActivity] = useState<any | null>(null);
  const [activityDialogOpen, setActivityDialogOpen] = useState(false);

  const formatPersianTime = (isoString?: string) => {
    if (!isoString) return "";
    try {
      const d = new Date(isoString);
      const hh = d.getHours().toString().padStart(2, "0");
      const mm = d.getMinutes().toString().padStart(2, "0");
      return toPersianDigits(`${hh}:${mm}`);
    } catch {
      return "";
    }
  };

  const currentJalaliMonthYear = useMemo(
    () =>
      new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
        month: "long",
        year: "numeric",
      }).format(currentMonthDate),
    [currentMonthDate]
  );

  const weekDays = [
    { full: "شنبه", medium: "شنبه", short: "ش", isWeekend: false },
    { full: "یک‌شنبه", medium: "۱شنبه", short: "۱ش", isWeekend: false },
    { full: "دوشنبه", medium: "۲شنبه", short: "۲ش", isWeekend: false },
    { full: "سه‌شنبه", medium: "۳شنبه", short: "۳ش", isWeekend: false },
    { full: "چهارشنبه", medium: "۴شنبه", short: "۴ش", isWeekend: false },
    { full: "پنج‌شنبه", medium: "۵شنبه", short: "۵ش", isWeekend: false },
    { full: "جمعه", medium: "جمعه", short: "ج", isWeekend: true },
  ];

  // Real Jalali month grid: walk back to the 1st of the viewed Persian month,
  // forward to the month end, pad to the Saturday-aligned weekday grid.
  // JS getDay(): Sun=0..Sat=6 → Saturday-first column index = (getDay() + 1) % 7.
  const grid = useMemo(() => {
    const today = new Date();
    const info = jalaliDayInfo(currentMonthDate);
    const isSameJalaliMonth = (d: Date) => {
      const i = jalaliDayInfo(d);
      return i.year === info.year && i.month === info.month;
    };

    const first = new Date(currentMonthDate);
    first.setHours(12, 0, 0, 0);
    while (!isSameJalaliMonth(first) || jalaliDayInfo(first).day !== 1) {
      first.setDate(first.getDate() - 1);
    }
    const last = new Date(first);
    last.setDate(last.getDate() + 62); // safely beyond any Jalali month (≤31 days)
    while (!isSameJalaliMonth(last)) {
      last.setDate(last.getDate() - 1);
    }

    const leadPad = (first.getDay() + 1) % 7; // Saturday-first offset
    const cells: (Date | null)[] = Array.from({ length: leadPad }, () => null);
    for (let d = new Date(first); d <= last; d.setDate(d.getDate() + 1)) {
      cells.push(new Date(d));
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return { cells, today };
  }, [currentMonthDate]);

  const { data: activitiesData, isLoading, refetch } = useQuery({
    queryKey: ["activities", filterType, filterDone],
    queryFn: () => {
      let url = "/activities?";
      if (filterType) url += `activity_type=${filterType}&`;
      if (filterDone !== "") url += `is_done=${filterDone}&`;
      return apiFetch<any>(url);
    },
  });

  const activities = useMemo(() => activitiesData?.items ?? [], [activitiesData]);

  // Group activities by absolute date key (YYYY-MM-DD) once — cells look up by
  // their own key, so no cross-month leakage by day-number alone.
  const activitiesByDay = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const act of activities) {
      const k = dateKey(new Date(act.due_date));
      const list = map.get(k) ?? [];
      list.push(act);
      map.set(k, list);
    }
    return map;
  }, [activities]);

  const handleToggleDone = async (activity: any) => {
    try {
      const nextDone = !activity.is_done;
      await apiFetch(`/activities/${activity.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_done: nextDone }),
      });
      refetch();
      queryClient.invalidateQueries({ queryKey: ["notifications-poll"] });
      toast({
        title: nextDone ? "وظیفه به وضعیت انجام شد تغییر یافت" : "وظیفه بازگشایی شد",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در تغییر وضعیت کار",
        description: getApiErrorMessage(err, "مشکلی در ذخیره رخ داد"),
        variant: "destructive",
      });
    }
  };

  const activityTypeMeta: Record<string, { label: string; icon: any; color: string }> = {
    task: { label: "وظیفه / کار", icon: CheckSquare, color: "text-info bg-info/10" },
    call: { label: "تماس تلفنی", icon: PhoneCall, color: "text-success bg-success/10" },
    meeting: { label: "جلسه حضوری/آنلاین", icon: Users, color: "text-info bg-info/10" },
    note: { label: "یادداشت", icon: FileText, color: "text-warning bg-warning/10" },
  };

  return (
    <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-black text-foreground tracking-tight">
              تقویم کاری و برنامه‌ریزی وظایف
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              زمان‌بندی تماس‌ها، جلسات، پیگیری‌ها و یادآوری هوشمند سررسیدها
            </p>
          </div>

          <Button
            onClick={() => {
              setSelectedActivity(null);
              setActivityDialogOpen(true);
            }}
            className="gap-2"
          >
            <Plus className="h-4 w-4" />
            <span>ثبت وظیفه جدید</span>
          </Button>
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-3xl bg-card border border-border">
          <div className="flex items-center gap-2">
            <Select
              value={filterType || "all"}
              onValueChange={(val) => setFilterType(val === "all" ? "" : val)}
            >
              <SelectTrigger
                aria-label="فیلتر نوع فعالیت"
                className="w-[160px] h-10 rounded-2xl"
              >
                <SelectValue placeholder="نوع فعالیت">
                  {TYPE_FILTER_LABELS[filterType || "all"]}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">تمام انواع فعالیت‌ها</SelectItem>
                  <SelectItem value="task">وظایف</SelectItem>
                  <SelectItem value="call">تماس‌ها</SelectItem>
                  <SelectItem value="meeting">جلسات</SelectItem>
                  <SelectItem value="note">یادداشت‌ها</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              value={filterDone === "" ? "all" : filterDone}
              onValueChange={(val) => setFilterDone(val === "all" ? "" : val)}
            >
              <SelectTrigger
                aria-label="فیلتر وضعیت انجام"
                className="w-[150px] h-10 rounded-2xl"
              >
                <SelectValue placeholder="تمام وضعیت‌ها">
                  {DONE_FILTER_LABELS[filterDone === "" ? "all" : filterDone]}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">تمام وضعیت‌ها</SelectItem>
                  <SelectItem value="false">در انتظار انجام</SelectItem>
                  <SelectItem value="true">تکمیل شده</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {viewMode === "grid" && (
              <div className="flex items-center gap-1.5 bg-muted/40 p-1 rounded-2xl border border-border">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="ماه قبل"
                  onClick={() => setCurrentMonthDate((d) => stepJalaliMonth(d, -1))}
                  className="h-8 w-8 rounded-xl"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <span className="text-xs font-black text-foreground px-2 min-w-[90px] text-center">
                  {currentJalaliMonthYear}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentMonthDate(new Date())}
                  className="h-7 px-2.5 rounded-xl text-[11px] font-bold"
                >
                  امروز
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="ماه بعد"
                  onClick={() => setCurrentMonthDate((d) => stepJalaliMonth(d, 1))}
                  className="h-8 w-8 rounded-xl"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
              </div>
            )}

            {/* View Mode Toggle */}
            <div className="flex items-center p-1 rounded-2xl bg-muted/60 border border-border">
              <Button
                type="button"
                variant={viewMode === "grid" ? "default" : "ghost"}
                size="sm"
                onClick={() => setViewMode("grid")}
                className="h-8 gap-1.5 rounded-xl text-xs font-black"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>تقویم ماهانه شمسی ({currentJalaliMonthYear})</span>
              </Button>
              <Button
                type="button"
                variant={viewMode === "list" ? "default" : "ghost"}
                size="sm"
                onClick={() => setViewMode("list")}
                className="h-8 gap-1.5 rounded-xl text-xs font-black"
              >
                <List className="h-3.5 w-3.5" />
                <span>نمایش کارتی</span>
              </Button>
            </div>

            <div className="text-xs text-muted-foreground font-bold hidden sm:block">
              مجموع: {toPersianDigits(activities?.length || 0)} مورد
            </div>
          </div>
        </div>

        {/* Activities View (Grid or List) */}
        {isLoading ? (
          <div className="text-center py-20 text-xs text-muted-foreground">
            در حال بارگذاری تقویم کاری...
          </div>
        ) : activities?.length === 0 ? (
          <div className="text-center py-16 rounded-3xl border border-dashed border-border bg-card/40 space-y-3">
            <CalendarIcon className="mx-auto h-10 w-10 text-muted-foreground opacity-40" />
            <p className="text-xs font-bold text-muted-foreground">
              هیچ وظیفه یا فعالیتی برای نمایش وجود ندارد.
            </p>
            <Button
              size="sm"
              onClick={() => {
                setSelectedActivity(null);
                setActivityDialogOpen(true);
              }}
            >
              ثبت اولین وظیفه
            </Button>
          </div>
        ) : viewMode === "grid" ? (
          <div className="overflow-x-auto pb-4">
            <div className="min-w-[700px] lg:min-w-0 space-y-2.5">
              {/* Jalali Weekday Headers */}
              <div className="grid grid-cols-7 gap-2">
                {weekDays.map((day, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      "py-2 text-center text-xs font-black rounded-xl select-none",
                      day.isWeekend
                        ? "bg-destructive/10 text-destructive border border-destructive/20 font-black"
                        : "bg-muted/40 text-muted-foreground border border-transparent"
                    )}
                  >
                    <span className="hidden xl:inline">{day.full}</span>
                    <span className="hidden sm:inline xl:hidden">{day.medium}</span>
                    <span className="inline sm:hidden">{day.short}</span>
                  </div>
                ))}
              </div>

              {/* Jalali Days Grid */}
              <div className="grid grid-cols-7 gap-2.5">
                {grid.cells.map((cell, idx) => {
                  if (!cell) {
                    return (
                      <div
                        key={`pad-${idx}`}
                        className="min-h-[125px] rounded-2xl bg-muted/10 border border-transparent"
                      />
                    );
                  }
                  const key = dateKey(cell);
                  const dayActivities = activitiesByDay.get(key) ?? [];
                  const isToday = dateKey(grid.today) === key;
                  const dayNum = jalaliDayInfo(cell).day;

                  return (
                    <div
                      key={key}
                      className={cn(
                        "min-h-[125px] p-2.5 rounded-2xl border flex flex-col justify-between transition-all",
                        isToday
                          ? "bg-card border-primary/60 shadow-sm ring-1 ring-primary/30"
                          : dayActivities.length > 0
                          ? "bg-card border-border/80 shadow-2xs hover:border-primary/50"
                          : "bg-muted/20 border-border/40"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            "text-xs font-black px-2 py-0.5 rounded-lg font-vazirmatn",
                            isToday
                              ? "text-primary-foreground bg-primary"
                              : "text-foreground bg-muted/50"
                          )}
                        >
                          {toPersianDigits(dayNum)}
                        </span>
                        {dayActivities.length > 0 && (
                          <span className="text-[10px] font-black text-primary bg-primary/10 px-1.5 py-0.5 rounded-md font-vazirmatn">
                            {toPersianDigits(dayActivities.length)} برنامه
                          </span>
                        )}
                      </div>

                      <div className="space-y-1.5 my-2 flex-1 overflow-y-auto max-h-28 pe-0.5">
                        {dayActivities.slice(0, 3).map((act: any) => {
                          const meta =
                            activityTypeMeta[act.type] || activityTypeMeta.task;
                          return (
                            <div
                              key={act.id}
                              onClick={() => {
                                setSelectedActivity(act);
                                setActivityDialogOpen(true);
                              }}
                              className={cn(
                                "p-1.5 rounded-lg text-[10px] flex flex-col gap-0.5 cursor-pointer transition-all border text-start shadow-2xs hover:shadow-xs",
                                act.is_done
                                  ? "bg-muted/70 text-muted-foreground border-border/40 line-through opacity-75"
                                  : `${meta.color} border-current/15 hover:scale-[1.01]`
                              )}
                              title={`${act.title} - ${formatPersianTime(act.due_date)}`}
                            >
                              <div className="flex items-center justify-between gap-1 text-[9px] font-bold">
                                <span className="font-vazirmatn opacity-90 tracking-tight">
                                  {formatPersianTime(act.due_date)}
                                </span>
                                <div className="flex items-center gap-1">
                                  {meta.label && (
                                    <span className="text-[8px] opacity-75 font-normal">
                                      {meta.label}
                                    </span>
                                  )}
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={
                                      act.is_done
                                        ? `بازگشایی فعالیت ${act.title}`
                                        : `انجام شد: ${act.title}`
                                    }
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleToggleDone(act);
                                    }}
                                    className={cn(
                                      "h-5 w-5 rounded-md border shrink-0",
                                      act.is_done
                                        ? "bg-success border-success text-success-foreground"
                                        : "border-current/25 hover:bg-background/60"
                                    )}
                                  >
                                    <Check className="h-3 w-3" />
                                  </Button>
                                </div>
                              </div>
                              <span className="font-vazirmatn font-bold text-[10px] line-clamp-2 leading-tight break-words text-start">
                                {act.title}
                              </span>
                            </div>
                          );
                        })}
                        {dayActivities.length > 3 && (
                          <div className="text-[10px] text-muted-foreground font-black text-center font-vazirmatn">
                            +{toPersianDigits(dayActivities.length - 3)} مورد دیگر
                          </div>
                        )}
                      </div>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedActivity(null);
                          setActivityDialogOpen(true);
                        }}
                        className="h-auto px-2 py-0.5 text-[10px] text-muted-foreground hover:text-foreground rounded hover:bg-muted/50 w-full justify-center"
                      >
                        + افزودن
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activities?.map((act: any) => {
              const meta = activityTypeMeta[act.type] || activityTypeMeta.task;
              const Icon = meta.icon;
              const dueDateObj = new Date(act.due_date);
              const isOverdue = dueDateObj < new Date() && !act.is_done;

              return (
                <Card
                  key={act.id}
                  onClick={() => {
                    setSelectedActivity(act);
                    setActivityDialogOpen(true);
                  }}
                  className={`p-5 space-y-3 transition-all cursor-pointer hover:border-primary/50 hover:shadow-md ${
                    act.is_done
                      ? "opacity-60 border-border"
                      : isOverdue
                      ? "border-destructive/40 bg-destructive/5"
                      : "border-border"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`h-9 w-9 rounded-2xl flex items-center justify-center ${meta.color}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <h3
                          className={`text-xs font-black ${
                            act.is_done
                              ? "line-through text-muted-foreground"
                              : "text-foreground"
                          }`}
                        >
                          {act.title}
                        </h3>
                        <span className="text-[10px] text-muted-foreground">
                          {meta.label}
                        </span>
                      </div>
                    </div>

                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={
                        act.is_done
                          ? `بازگشایی فعالیت ${act.title}`
                          : `انجام شد: ${act.title}`
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleDone(act);
                      }}
                      className={`h-6 w-6 rounded-lg border ${
                        act.is_done
                          ? "bg-success border-success text-success-foreground"
                          : "border-input hover:bg-muted"
                      }`}
                    >
                      {act.is_done && <CheckCircle2 className="h-4 w-4" />}
                    </Button>
                  </div>

                  {act.note && (
                    <p className="text-xs text-muted-foreground bg-muted/30 p-2.5 rounded-xl">
                      {act.note}
                    </p>
                  )}

                  <div className="pt-2 border-t border-border/50 flex items-center justify-between text-[11px] text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <Clock
                        className={`h-3.5 w-3.5 ${
                          isOverdue ? "text-destructive" : ""
                        }`}
                      />
                      <span className={isOverdue ? "text-destructive font-black" : ""}>
                        {dueDateObj.toLocaleDateString("fa-IR")} - {formatPersianTime(act.due_date)}
                      </span>
                    </div>

                    {isOverdue && (
                      <span className="text-destructive font-black">
                        مهلت منقضی شده!
                      </span>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {/* Activity Dialog (Create / Edit / Delete - T064) */}
        <ActivityDialog
          activity={selectedActivity}
          open={activityDialogOpen}
          onOpenChange={setActivityDialogOpen}
          onSuccess={() => {
            refetch();
            setSelectedActivity(null);
          }}
        />
      </div>
  );
}
