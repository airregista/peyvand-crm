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
  ChevronLeft,
  ChevronRight,
  Filter,
  LayoutGrid,
  List,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { dateKey, jalaliDayInfo, jalaliDayLabel, toPersianDigits } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/lib/use-toast";
import { ShamsiDatePicker } from "@/components/calendar/shamsi-date-picker";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function CalendarPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [filterType, setFilterType] = useState<string>("");
  const [filterDone, setFilterDone] = useState<string>("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // Form states
  const [title, setTitle] = useState("");
  const [type, setType] = useState("task");
  const [dueHours, setDueHours] = useState(24);
  const [customDueDate, setCustomDueDate] = useState<Date | null>(null);
  const [note, setNote] = useState("");

  const currentJalaliMonthYear = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    month: "long",
    year: "numeric",
  }).format(new Date());

  const weekDays = ["شنبه", "۱شنبه", "۲شنبه", "۳شنبه", "۴شنبه", "۵شنبه", "جمعه"];

  // Real Jalali month grid: walk back to the 1st of the current Persian month,
  // forward to the month end, pad to the Saturday-aligned weekday grid.
  // JS getDay(): Sun=0..Sat=6 → Saturday-first column index = (getDay() + 1) % 7.
  const grid = useMemo(() => {
    const today = new Date();
    const info = jalaliDayInfo(today);
    const isSameJalaliMonth = (d: Date) => {
      const i = jalaliDayInfo(d);
      return i.year === info.year && i.month === info.month;
    };

    const first = new Date(today);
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
  }, []);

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
        description: err.detail || "مشکلی در ذخیره رخ داد",
        variant: "destructive",
      });
    }
  };

  const handleCreateActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    const dueDate = customDueDate
      ? customDueDate.toISOString()
      : new Date(Date.now() + dueHours * 3600 * 1000).toISOString();

    try {
      await apiFetch("/activities", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          type,
          due_date: dueDate,
          note: note.trim() || null,
        }),
      });
      setCreateModalOpen(false);
      setTitle("");
      setNote("");
      setCustomDueDate(null);
      refetch();
      toast({
        title: "فعالیت با موفقیت ثبت شد",
        description: `وظیفه «${title}» به تقویم کاری افزوده شد`,
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در ثبت فعالیت",
        description: err.detail || "مشکلی در ذخیره رخ داد",
        variant: "destructive",
      });
    }
  };

  const activityTypeMeta: Record<string, { label: string; icon: any; color: string }> = {
    task: { label: "وظیفه / کار", icon: CheckSquare, color: "text-blue-600 bg-blue-500/10" },
    call: { label: "تماس تلفنی", icon: PhoneCall, color: "text-emerald-600 bg-emerald-500/10" },
    meeting: { label: "جلسه حضوری/آنلاین", icon: Users, color: "text-purple-600 bg-purple-500/10" },
    note: { label: "یادداشت", icon: FileText, color: "text-amber-600 bg-amber-500/10" },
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

          <Button onClick={() => setCreateModalOpen(true)} className="gap-2">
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
              <SelectTrigger className="w-[160px] h-10 rounded-2xl">
                <SelectValue placeholder="نوع فعالیت" />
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
              <SelectTrigger className="w-[150px] h-10 rounded-2xl">
                <SelectValue placeholder="تمام وضعیت‌ها" />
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

          <div className="flex items-center gap-3">
            {/* View Mode Toggle */}
            <div className="flex items-center p-1 rounded-2xl bg-muted/60 border border-border">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                  viewMode === "grid"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>تقویم ماهانه شمسی ({currentJalaliMonthYear})</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                  viewMode === "list"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>نمایش کارتی</span>
              </button>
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
            <Button size="sm" onClick={() => setCreateModalOpen(true)}>
              ثبت اولین وظیفه
            </Button>
          </div>
        ) : viewMode === "grid" ? (
          <div className="space-y-3">
            {/* Jalali Weekday Headers */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {weekDays.map((dayName) => (
                <div
                  key={dayName}
                  className="py-2 text-center text-xs font-black text-muted-foreground bg-muted/40 rounded-xl"
                >
                  {dayName}
                </div>
              ))}
            </div>

            {/* Jalali Days Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {grid.cells.map((cell, idx) => {
                if (!cell) {
                  return <div key={`pad-${idx}`} className="min-h-[120px] rounded-2xl bg-muted/10 border border-transparent" />;
                }
                const key = dateKey(cell);
                const dayActivities = activitiesByDay.get(key) ?? [];
                const isToday = dateKey(grid.today) === key;
                const dayNum = jalaliDayInfo(cell).day;

                return (
                  <div
                    key={key}
                    className={`min-h-[120px] p-3 rounded-2xl border flex flex-col justify-between transition-all ${
                      isToday
                        ? "bg-card border-primary/60 shadow-sm"
                        : dayActivities.length > 0
                        ? "bg-card border-border/80 shadow-xs hover:border-primary/50"
                        : "bg-muted/20 border-border/40"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-black px-2 py-0.5 rounded-lg ${
                        isToday ? "text-primary-foreground bg-primary" : "text-foreground bg-muted/50"
                      }`}>
                        {toPersianDigits(dayNum)}
                      </span>
                      {dayActivities.length > 0 && (
                        <span className="text-[10px] font-black text-primary bg-primary/10 px-1.5 py-0.5 rounded-md">
                          {toPersianDigits(dayActivities.length)} برنامه
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5 my-2 flex-1 overflow-y-auto max-h-24">
                      {dayActivities.slice(0, 3).map((act: any) => {
                        const meta =
                          activityTypeMeta[act.type] || activityTypeMeta.task;
                        return (
                          <div
                            key={act.id}
                            onClick={() => handleToggleDone(act)}
                            className={`p-1.5 rounded-lg text-[10px] flex items-center gap-1.5 cursor-pointer truncate transition-colors ${
                              act.is_done
                                ? "bg-muted text-muted-foreground line-through"
                                : `${meta.color} font-bold`
                            }`}
                            title={act.title}
                          >
                            <span className="truncate">{act.title}</span>
                          </div>
                        );
                      })}
                      {dayActivities.length > 3 && (
                        <div className="text-[10px] text-muted-foreground font-black text-center">
                          +{toPersianDigits(dayActivities.length - 3)} مورد دیگر
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => setCreateModalOpen(true)}
                      className="text-[10px] text-muted-foreground hover:text-foreground text-center py-0.5 rounded hover:bg-muted/50 transition-colors"
                    >
                      + افزودن
                    </button>
                  </div>
                );
              })}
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
                <div
                  key={act.id}
                  className={`p-5 rounded-3xl border bg-card space-y-3 transition-all ${
                    act.is_done
                      ? "opacity-60 border-border"
                      : isOverdue
                      ? "border-destructive/40 bg-destructive/5"
                      : "border-border hover:shadow-md"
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

                    <button
                      onClick={() => handleToggleDone(act)}
                      className={`h-6 w-6 rounded-lg border flex items-center justify-center transition-colors ${
                        act.is_done
                          ? "bg-emerald-500 border-emerald-500 text-white"
                          : "border-input hover:bg-muted"
                      }`}
                    >
                      {act.is_done && <CheckCircle2 className="h-4 w-4" />}
                    </button>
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
                        {dueDateObj.toLocaleDateString("fa-IR")}
                      </span>
                    </div>

                    {isOverdue && (
                      <span className="text-destructive font-black">
                        مهلت منقضی شده!
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Create Task Modal */}
        <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>ثبت وظیفه یا فعالیت جدید</DialogTitle>
            </DialogHeader>

            <form onSubmit={handleCreateActivity} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">
                  عنوان فعالیت
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: پیگیری تایید پیش‌فاکتور با مهندس رضایی"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground">نوع فعالیت</label>
                  <Select value={type} onValueChange={setType}>
                    <SelectTrigger className="h-11 rounded-2xl">
                      <SelectValue placeholder="انتخاب نوع" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="task">وظیفه / کار</SelectItem>
                        <SelectItem value="call">تماس تلفنی</SelectItem>
                        <SelectItem value="meeting">جلسه</SelectItem>
                        <SelectItem value="note">یادداشت</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground">سررسید سریع</label>
                  <Select
                    value={String(dueHours)}
                    onValueChange={(val) => {
                      setDueHours(Number(val));
                      setCustomDueDate(null);
                    }}
                  >
                    <SelectTrigger className="h-11 rounded-2xl">
                      <SelectValue placeholder="انتخاب موعد" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="2">۲ ساعت آینده</SelectItem>
                        <SelectItem value="24">فردا (۲۴ ساعت)</SelectItem>
                        <SelectItem value="48">۲ روز آینده</SelectItem>
                        <SelectItem value="168">هفته آینده</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Shamsi Date Picker for Custom Due Date */}
              <div className="space-y-1.5">
                <ShamsiDatePicker
                  label="یا انتخاب تاریخ دقیق شمسی"
                  value={customDueDate}
                  onChange={(date) => {
                    setCustomDueDate(date);
                  }}
                  placeholder="انتخاب روز از تقویم شمسی..."
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">توضیحات تکمیلی</label>
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="نکات قابل پیگیری یا شماره تماس..."
                  rows={2}
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateModalOpen(false)}
                >
                  انصراف
                </Button>
                <Button type="submit">ثبت در تقویم</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
  );
}
