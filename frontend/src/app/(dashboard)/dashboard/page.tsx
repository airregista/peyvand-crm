"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  UserPlus,
  Users,
  Kanban,
  Calendar,
  TrendingUp,
  BarChart3,
  Clock,
  ArrowRight,
  Plus,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  ChevronLeft,
  Trophy,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { formatMoney, toPersianDigits, formatThousands } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { statusLabelMap, roleLabelMap } from "@/lib/label-maps";
import { DASHBOARD_LEADS_PAGE_SIZE } from "@/lib/constants";

const activityTypeMap: Record<string, string> = {
  call: "تماس تلفنی",
  meeting: "جلسه حضوری",
  task: "وظیفه پیگیری",
  email: "ارسال ایمیل",
  note: "یادداشت",
};

export default function DashboardPage() {
  const { user } = useAuth();

  const { data: boardData } = useQuery({
    queryKey: ["pipeline-board"],
    queryFn: () => apiFetch<any>("/deals/board"),
  });

  const { data: wonBoardData } = useQuery({
    queryKey: ["won-deals-metric", user?.role, user?.id],
    queryFn: () => apiFetch<any>("/deals/board?status=won"),
    enabled: user?.role === "sales_manager" || user?.role === "sales_agent",
  });

  const { data: leadsData } = useQuery({
    queryKey: ["leads-quick"],
    queryFn: () => apiFetch<any>(`/leads?page=1&page_size=${DASHBOARD_LEADS_PAGE_SIZE}`),
  });

  const { data: activitiesData } = useQuery({
    queryKey: ["activities-quick"],
    queryFn: () => apiFetch<any>("/activities?is_done=false"),
  });

  const activities = activitiesData?.items ?? [];

  return (
    <div className="space-y-6 select-none font-vazirmatn">
        {/* Welcome Banner */}
        <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-card to-muted/50 border border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-xl sm:text-2xl font-black text-foreground">
                خوش آمدید، {user?.fullName || "همکار گرامی"}
              </span>
              <span className="rounded-full bg-accent text-accent-foreground px-2.5 py-0.5 text-xs font-black">
                {user?.role ? roleLabelMap[user.role] || user.role : "کارشناس فروش"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              خلاصه وضعیت کارتابل، سرنخ‌های ورودی و پیگیری‌های امروز شما در سامانه پیوند
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link href="/leads">
              <Button size="sm" variant="accent" className="gap-1.5">
                <Plus className="h-4 w-4" />
                <span>سرنخ جدید</span>
              </Button>
            </Link>
            <Link href="/pipeline">
              <Button size="sm" variant="outline" className="gap-1.5">
                <Kanban className="h-4 w-4" />
                <span>مشاهده پایپ‌لاین</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* Quick Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-3xl border border-border bg-card space-y-2">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-bold">ارزش کل پایپ‌لاین</span>
              <div className="h-8 w-8 rounded-xl bg-accent text-accent-foreground flex items-center justify-center">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
            <div className="text-xl font-black text-foreground">
              {formatMoney(boardData?.total_pipeline_value || 0)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {formatThousands(boardData?.total_deal_count || 0)} فرصت فروش در جریان
            </p>
          </div>

          <div className="p-5 rounded-3xl border border-border bg-card space-y-2">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-bold">سرنخ‌های جدید</span>
              <div className="h-8 w-8 rounded-xl bg-info/10 text-info flex items-center justify-center">
                <UserPlus className="h-4 w-4" />
              </div>
            </div>
            <div className="text-xl font-black text-foreground">
              {formatThousands(leadsData?.total || 0)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              در انتظار پیگیری و واجد شرایط‌سازی
            </p>
          </div>

          <div className="p-5 rounded-3xl border border-border bg-card space-y-2">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-bold">وظایف در انتظار انجام</span>
              <div className="h-8 w-8 rounded-xl bg-warning/10 text-warning flex items-center justify-center">
                <Clock className="h-4 w-4" />
              </div>
            </div>
            <div className="text-xl font-black text-foreground">
              {formatThousands(activities.length || 0)}
            </div>
            <p className="text-[11px] text-muted-foreground">
              تماس‌ها و جلسات تقویم کاری
            </p>
          </div>

          {user?.role === "admin" ? (
            <div className="p-5 rounded-3xl border border-border bg-card space-y-2">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs font-bold">امنیت و اتصال صف</span>
                <div className="h-8 w-8 rounded-xl bg-success/10 text-success flex items-center justify-center">
                  <ShieldCheck className="h-4 w-4" />
                </div>
              </div>
              <div className="text-sm font-black text-success pt-1">
                Redis + ARQ متصل
              </div>
              <p className="text-[11px] text-muted-foreground">
                پردازش نامتقارن کمپین‌ها و رویدادها
              </p>
            </div>
          ) : user?.role === "sales_manager" ? (
            <div className="p-5 rounded-3xl border border-border bg-card space-y-2">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs font-bold">فروش موفق کل تیم</span>
                <div className="h-8 w-8 rounded-xl bg-accent text-accent-foreground flex items-center justify-center">
                  <Trophy className="h-4 w-4" />
                </div>
              </div>
              <div className="text-xl font-black text-foreground">
                {formatMoney(wonBoardData?.total_pipeline_value || 0)}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {formatThousands(wonBoardData?.total_deal_count || 0)} معامله موفق در تیم
              </p>
            </div>
          ) : (
            <div className="p-5 rounded-3xl border border-border bg-card space-y-2">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs font-bold">معاملات موفق من</span>
                <div className="h-8 w-8 rounded-xl bg-success/10 text-success flex items-center justify-center">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
              </div>
              <div className="text-xl font-black text-foreground">
                {formatMoney(wonBoardData?.total_pipeline_value || 0)}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {formatThousands(wonBoardData?.total_deal_count || 0)} معامله برنده شما
              </p>
            </div>
          )}
        </div>

        {/* 2-Column Section: Recent Leads & Upcoming Tasks */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Leads */}
          <div className="p-6 rounded-3xl border border-border bg-card space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-accent-foreground" />
                <h3 className="text-sm font-extrabold text-foreground">
                  آخرین سرنخ‌های ورودی
                </h3>
              </div>
              <Link
                href="/leads"
                className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-0.5"
              >
                <span>مشاهده همه</span>
                <ChevronLeft className="h-3 w-3" />
              </Link>
            </div>

            <div className="space-y-2.5">
              {leadsData?.items?.length === 0 ? (
                <div className="text-center py-8 text-xs text-muted-foreground">
                  سرنخ جدیدی برای نمایش وجود ندارد.
                </div>
              ) : (
                leadsData?.items?.map((lead: any) => (
                  <div
                    key={lead.id}
                    className="p-3.5 rounded-2xl bg-muted/30 border border-border/60 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-extrabold text-foreground">
                        {lead.full_name}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {lead.company_name || "مشتری مستقیم"} • {lead.source}
                      </p>
                    </div>
                    {(() => {
                      const statusMeta = statusLabelMap[lead.status] || {
                        label: lead.status,
                        variant: "secondary" as const,
                      };
                      return (
                        <Badge variant={statusMeta.variant as any} className="text-[10px]">
                          {statusMeta.label}
                        </Badge>
                      );
                    })()}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Upcoming Tasks */}
          <div className="p-6 rounded-3xl border border-border bg-card space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-warning" />
                <h3 className="text-sm font-extrabold text-foreground">
                  وظایف و پیگیری‌های نزدیک
                </h3>
              </div>
              <Link
                href="/calendar"
                className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-0.5"
              >
                <span>تقویم کامل</span>
                <ChevronLeft className="h-3 w-3" />
              </Link>
            </div>

            <div className="space-y-2.5">
              {activities.length === 0 ? (
                <div className="text-center py-8 text-xs text-muted-foreground">
                  تمامی وظایف انجام شده‌اند!
                </div>
              ) : (
                activities.slice(0, 5).map((act: any) => (
                  <div
                    key={act.id}
                    className="p-3.5 rounded-2xl bg-muted/30 border border-border/60 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-extrabold text-foreground">{act.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {toPersianDigits(new Date(act.due_date).toLocaleDateString("fa-IR"))}
                      </p>
                    </div>
                    <span className="text-[10px] bg-muted px-2.5 py-1 rounded-full font-bold text-muted-foreground leading-none inline-flex items-center">
                      {activityTypeMap[act.type] || act.type}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
  );
}
