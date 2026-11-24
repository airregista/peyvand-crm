"use client";

import React, { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Phone,
  Users,
  Check,
  X,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TaskActionCardProps, TaskListCardProps, TaskActivityItem } from "./types";
import { toPersianDigits } from "@/lib/formatters";

function getActivityTypeDetails(type: string) {
  const t = (type || "").toUpperCase();
  if (t === "CALL") {
    return {
      label: "تماس تلفنی",
      icon: Phone,
      variant: "secondary" as const,
    };
  }
  if (t === "MEETING") {
    return {
      label: "جلسه کاری",
      icon: Users,
      variant: "outline" as const,
    };
  }
  return {
    label: "وظیفه / پیگیری",
    icon: CheckCircle2,
    variant: "default" as const,
  };
}

export function TaskListCard({ data, onCompleteTask }: TaskListCardProps) {
  const activities = data?.activities || [];
  const totalCount = data?.total_count ?? activities.length;
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const handleComplete = async (taskId: string, title?: string) => {
    if (!onCompleteTask) return;
    try {
      setLoadingId(taskId);
      await onCompleteTask(taskId, title);
      setCompletedIds((prev) => new Set(prev).add(taskId));
    } catch (err) {
      console.error("Error completing task", err);
    } finally {
      setLoadingId(null);
    }
  };

  if (activities.length === 0) {
    return (
      <Card className="w-full font-vazirmatn text-right border-border/80 bg-card/60 shadow-sm" dir="rtl">
        <CardContent className="p-4 flex flex-col items-center justify-center text-center space-y-2">
          <CheckCircle2 className="h-8 w-8 text-muted-foreground/60" />
          <span className="text-xs font-medium text-muted-foreground">
            هیچ وظیفه فعالی در این بازه زمانی یافت نشد.
          </span>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full font-vazirmatn text-right border-border bg-card shadow-sm" dir="rtl">
      <CardHeader className="p-3.5 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
            <Calendar className="h-4 w-4 text-primary" />
            <span>برنامه و وظایف کاری</span>
          </div>
          <Badge variant="secondary" className="text-[10px] font-semibold">
            {toPersianDigits(totalCount)} مورد
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-3.5 pt-1 space-y-2">
        {activities.map((task: TaskActivityItem) => {
          const typeInfo = getActivityTypeDetails(task.type);
          const IconComp = typeInfo.icon;
          const isDone = task.is_done || completedIds.has(task.id);

          return (
            <Card
              key={task.id}
              className="p-2.5 border-border/60 bg-muted/20 flex items-center justify-between gap-3 shadow-none transition-colors hover:bg-muted/40"
            >
              <div className="space-y-1 overflow-hidden">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-xs font-bold text-foreground truncate ${isDone ? "line-through text-muted-foreground" : ""}`}>
                    {task.title}
                  </span>
                  <Badge variant={typeInfo.variant} className="text-[10px] py-0 px-1.5 gap-1">
                    <IconComp className="h-3 w-3" />
                    <span>{typeInfo.label}</span>
                  </Badge>
                </div>

                {task.due_date && (
                  <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    <span>{task.due_jalali || toPersianDigits(task.due_date.substring(0, 10))}</span>
                  </div>
                )}
              </div>

              {isDone ? (
                <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-500/40 bg-emerald-500/10 gap-1 shrink-0 py-0.5">
                  <Check className="h-3 w-3" />
                  <span>انجام شد</span>
                </Badge>
              ) : onCompleteTask ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={loadingId === task.id}
                  onClick={() => handleComplete(task.id, task.title)}
                  className="h-7 px-2.5 text-[10px] gap-1 shrink-0 font-medium hover:bg-emerald-500/10 hover:text-emerald-700 hover:border-emerald-500/40"
                >
                  <Check className="h-3 w-3 text-emerald-600" />
                  <span>{loadingId === task.id ? "در حال ثبت..." : "تکمیل"}</span>
                </Button>
              ) : null}
            </Card>
          );
        })}
      </CardContent>
    </Card>
  );
}

export function TaskActionCard({ data, onConfirm, onCancel }: TaskActionCardProps) {
  const [loading, setLoading] = useState(false);
  const [confirmed, setConfirmed] = useState(data.status === "confirmed");
  const [cancelled, setCancelled] = useState(data.status === "cancelled");
  const typeInfo = getActivityTypeDetails(data.type || "TASK");
  const IconComp = typeInfo.icon;

  const handleConfirm = async () => {
    try {
      setLoading(true);
      await onConfirm(data.action_type, data.staged_params);
      setConfirmed(true);
    } catch (err) {
      console.error("Action confirmation failed", err);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setCancelled(true);
    onCancel();
  };

  if (confirmed) {
    return (
      <Card className="w-full font-vazirmatn text-right border-emerald-500/40 bg-emerald-500/10 shadow-sm" dir="rtl">
        <CardContent className="p-3.5 flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>عملیات «{data.title}» با موفقیت تأیید و در سیستم ثبت شد.</span>
        </CardContent>
      </Card>
    );
  }

  if (cancelled) {
    return (
      <Card className="w-full font-vazirmatn text-right border-muted bg-muted/30 shadow-sm" dir="rtl">
        <CardContent className="p-3.5 flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <X className="h-4 w-4 shrink-0" />
          <span>عملیات توسط کاربر لغو گردید و داده‌ای ذخیره نشد.</span>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full font-vazirmatn text-right border-primary/40 bg-card shadow-sm" dir="rtl">
      <CardHeader className="p-3.5 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
            <Sparkles className="h-4 w-4 text-primary" />
            <span>نیاز به تأیید کاربر (پیش‌نویس اقدام)</span>
          </div>
          <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-500/40 bg-amber-500/10">
            در انتظار تأیید
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-3.5 pt-1 space-y-2">
        <div className="p-3 rounded-lg bg-muted/40 border border-border/60 space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-foreground">{data.title}</span>
            <Badge variant={typeInfo.variant} className="text-[10px] py-0 px-1.5 gap-1">
              <IconComp className="h-3 w-3" />
              <span>{typeInfo.label}</span>
            </Badge>
          </div>

          {data.due_date && (
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              <span>زمان سررسید: {data.due_jalali || toPersianDigits(data.due_date.substring(0, 16).replace("T", " "))}</span>
            </div>
          )}
        </div>
      </CardContent>

      <CardFooter className="p-3.5 pt-0 flex items-center justify-end gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={loading}
          onClick={handleCancel}
          className="h-8 px-3 text-xs gap-1"
        >
          <X className="h-3.5 w-3.5" />
          <span>انصراف</span>
        </Button>
        <Button
          size="sm"
          variant="default"
          disabled={loading}
          onClick={handleConfirm}
          className="h-8 px-3 text-xs gap-1"
        >
          <Check className="h-3.5 w-3.5" />
          <span>{loading ? "در حال ثبت..." : "تأیید و ثبت"}</span>
        </Button>
      </CardFooter>
    </Card>
  );
}
