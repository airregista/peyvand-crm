"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { toPersianDigits } from "@/lib/formatters";
import { Button } from "@/components/ui/button";

export function NotificationBell() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data: pollData } = useQuery({
    queryKey: ["notifications-poll"],
    queryFn: () => apiFetch<any>("/notifications/poll"),
    refetchInterval: 35000, // 35s short polling
    refetchOnWindowFocus: true,
  });

  const unreadCount = pollData?.unread_count || 0;

  const handleMarkTaskDone = async (taskId: string) => {
    try {
      await apiFetch(`/activities/${taskId}`, {
        method: "PATCH",
        body: JSON.stringify({ is_done: true }),
      });
      queryClient.invalidateQueries({ queryKey: ["notifications-poll"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
    } catch {
      // silent
    }
  };

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen(!open)}
        className="relative h-11 w-11 min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted border border-border transition-colors"
        title="اعلانات و وظایف سررسید"
        aria-label="اعلانات"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 h-5 min-w-[20px] px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-black flex items-center justify-center animate-pulse shadow-sm">
            {toPersianDigits(unreadCount)}
          </span>
        )}
      </Button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
          />
          <div className="absolute end-0 mt-2 w-80 sm:w-96 rounded-3xl border border-border bg-card shadow-2xl p-4 z-50 space-y-3 font-vazirmatn text-right animate-in fade-in-0 zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-2 border-b border-border/60">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-foreground">
                  اعلانات و وظایف فوری
                </span>
                <span className="text-[10px] bg-accent text-accent-foreground px-2 py-0.5 rounded-full font-bold">
                  {toPersianDigits(unreadCount)} مورد
                </span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setOpen(false)}
                className="h-8 w-8 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted"
                aria-label="بستن"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="max-h-80 overflow-y-auto space-y-2.5">
              {unreadCount === 0 ? (
                <div className="text-center py-8 text-xs text-muted-foreground">
                  هیچ اعلان یا وظیفه سررسید نشده‌ای ندارید.
                </div>
              ) : (
                <>
                  {/* Due Tasks */}
                  {pollData?.due_tasks?.map((task: any) => (
                    <div
                      key={task.id}
                      className="p-3 rounded-2xl bg-muted/40 border border-border/70 flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-foreground">
                          <Clock
                            className={`h-3.5 w-3.5 ${
                              task.is_overdue
                                ? "text-destructive"
                                : "text-warning"
                            }`}
                          />
                          <span>{task.title}</span>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {task.is_overdue
                            ? "مهلت انجام منقضی شده است!"
                            : "موعد سررسید نزدیک است"}
                        </p>
                      </div>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleMarkTaskDone(task.id)}
                        className="h-8 px-2.5 rounded-xl border-border hover:bg-success/10 hover:text-success text-muted-foreground text-[11px] font-bold flex items-center gap-1 transition-colors"
                        title="علامت‌گذاری به عنوان انجام‌شده"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>انجام شد</span>
                      </Button>
                    </div>
                  ))}

                  {/* Rotten Deals */}
                  {pollData?.rotten_deals?.map((deal: any) => (
                    <div
                      key={deal.id}
                      className="p-3 rounded-2xl bg-destructive/5 border border-destructive/20 text-xs space-y-1"
                    >
                      <div className="flex items-center gap-1.5 font-black text-destructive">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>فرصت راکد: {deal.title}</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {toPersianDigits(deal.days_inactive)} روز است هیچ
                        فعالیتی برای این معامله ثبت نشده است.
                      </p>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
