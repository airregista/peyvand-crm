"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  TrendingUp,
  Award,
  Users,
  DollarSign,
  Percent,
  CheckSquare,
  ShieldAlert,
  ArrowUpRight,
  Trophy,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { formatMoney, toPersianDigits } from "@/lib/formatters";
import { Badge } from "@/components/ui/badge";
import { PeyvandLogo } from "@/components/shared/peyvand-logo";

export default function ReportingPage() {
  const { user } = useAuth();

  const isManagerOrAdmin =
    user?.role === "admin" || user?.role === "sales_manager";

  const { data: kpiData, isLoading: loadingKpi } = useQuery({
    queryKey: ["reporting-kpi"],
    queryFn: () => apiFetch<any>("/reporting/kpi"),
    enabled: isManagerOrAdmin,
  });

  const { data: leaderboard, isLoading: loadingLeaderboard } = useQuery({
    queryKey: ["reporting-leaderboard"],
    queryFn: () => apiFetch<any[]>("/reporting/agent-performance"),
    enabled: isManagerOrAdmin,
  });

  return (
    <div className="space-y-6">
        {/* Print-Only Header per Spec 010 FR-010 */}
        <div className="hidden print:flex items-end justify-between border-b border-black pb-4 mb-6">
          {/* FR-010/US5: horizontal lockup in mono-black for crisp grayscale printing */}
          <PeyvandLogo variant="mono-black" showWordmark size="xl" />
          <div className="text-left text-[10px] text-muted-foreground">
            <div>تاریخ چاپ: {toPersianDigits(new Date().toLocaleDateString("fa-IR"))}</div>
            <div>محرمانه - ویژه مدیران</div>
          </div>
        </div>

        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-black text-foreground tracking-tight">
              داشبورد تحلیلی و گزارشات عملکرد مدیران
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              شاخص‌های کلیدی عملکرد (KPIs)، درآمد محقق‌شده و رتبه‌بندی ۴گانه کارشناسان فروش
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full bg-accent text-accent-foreground px-3 py-1 text-xs font-black">
              سطح دسترسی: مدیران
            </span>
          </div>
        </div>

        {!isManagerOrAdmin ? (
          <div className="p-8 rounded-3xl border border-destructive/20 bg-destructive/5 text-center space-y-3">
            <ShieldAlert className="mx-auto h-12 w-12 text-destructive" />
            <h2 className="text-sm font-extrabold text-foreground">
              دسترسی محدود شده است
            </h2>
            <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
              مشاهده آمار جامع فروش شرکت، درآمد کل و رتبه‌بندی عملکرد تیم فروش،
              منحصراً در اختیار «مدیر فروش» و «مدیر سیستم» است.
            </p>
          </div>
        ) : (
          <>
            {/* KPI Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 rounded-3xl border border-border bg-card space-y-2">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="text-xs font-bold">فروش قطعی (Won)</span>
                  <div className="h-8 w-8 rounded-xl bg-success/10 text-success flex items-center justify-center">
                    <TrendingUp className="h-4 w-4" />
                  </div>
                </div>
                <div className="text-xl font-black text-foreground">
                  {formatMoney(kpiData?.total_won_revenue || 0)}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  از مجموع {toPersianDigits(kpiData?.won_deals_count || 0)} معامله برنده
                </p>
              </div>

              <div className="p-5 rounded-3xl border border-border bg-card space-y-2">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="text-xs font-bold">ارزش پایپ‌لاین جاری</span>
                  <div className="h-8 w-8 rounded-xl bg-info/10 text-info flex items-center justify-center">
                    <BarChart3 className="h-4 w-4" />
                  </div>
                </div>
                <div className="text-xl font-black text-foreground">
                  {formatMoney(kpiData?.total_pipeline_value || 0)}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  فرصت‌های باز در حال مذاکره
                </p>
              </div>

              <div className="p-5 rounded-3xl border border-border bg-card space-y-2">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="text-xs font-bold">نرخ موفقیت (Win Rate)</span>
                  <div className="h-8 w-8 rounded-xl bg-accent text-accent-foreground flex items-center justify-center">
                    <Percent className="h-4 w-4" />
                  </div>
                </div>
                <div className="text-xl font-black text-foreground">
                  {toPersianDigits(kpiData?.win_rate_percentage || 0)}٪
                </div>
                <p className="text-[11px] text-muted-foreground">
                  نسبت بردهای قطعی به کل پرونده‌ها
                </p>
              </div>

              <div className="p-5 rounded-3xl border border-border bg-card space-y-2">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="text-xs font-bold">مجموع مشتریان رسمی</span>
                  <div className="h-8 w-8 rounded-xl bg-secondary text-secondary-foreground flex items-center justify-center">
                    <Users className="h-4 w-4" />
                  </div>
                </div>
                <div className="text-xl font-black text-foreground">
                  {toPersianDigits(kpiData?.total_customers_count || 0)}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  و {toPersianDigits(kpiData?.active_leads_count || 0)} سرنخ در گردش
                </p>
              </div>
            </div>

            {/* 4-Metric Leaderboard Table */}
            <div className="p-6 rounded-3xl border border-border bg-card space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-warning" />
                  <h2 className="text-sm font-black text-foreground">
                    جدول عملکرد و لیدربورد کارشناسان فروش
                  </h2>
                </div>
                <span className="text-xs text-muted-foreground">
                  مرتب‌سازی بر اساس درآمد محقق شده
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="pb-3 font-bold ps-2">رتبه</th>
                      <th className="pb-3 font-bold">نام کارشناس فروش</th>
                      <th className="pb-3 font-bold">فروش قطعی (تومان)</th>
                      <th className="pb-3 font-bold">تعداد معامله موفق</th>
                      <th className="pb-3 font-bold">درصد موفقیت (Win Rate)</th>
                      <th className="pb-3 font-bold pe-2">فعالیت‌های تکمیل‌شده</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {leaderboard?.map((agent: any, idx: number) => {
                      const rank = idx + 1;
                      const isTop3 = rank <= 3;
                      const badgeBg =
                        rank === 1
                          ? "bg-warning/20 text-warning"
                          : rank === 2
                          ? "bg-muted text-muted-foreground"
                          : rank === 3
                          ? "bg-warning/15 text-warning"
                          : "bg-muted text-muted-foreground";

                      return (
                        <tr
                          key={agent.agent_id}
                          className="hover:bg-muted/30 transition-colors"
                        >
                          <td className="py-3.5 ps-2">
                            <span
                              className={`h-7 w-7 rounded-xl font-black inline-flex items-center justify-center text-xs ${badgeBg}`}
                            >
                              {toPersianDigits(rank)}
                            </span>
                          </td>
                          <td className="py-3.5 font-extrabold text-foreground">
                            {agent.full_name}
                          </td>
                          <td className="py-3.5 font-black text-foreground">
                            {formatMoney(agent.won_revenue)}
                          </td>
                          <td className="py-3.5 text-muted-foreground font-bold">
                            {toPersianDigits(agent.won_deals_count)} معامله
                          </td>
                          <td className="py-3.5">
                            <span className="font-extrabold text-success">
                              {toPersianDigits(agent.win_rate_percentage)}٪
                            </span>
                          </td>
                          <td className="py-3.5 pe-2 font-bold text-muted-foreground">
                            {toPersianDigits(agent.completed_activities_count)} وظیفه
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
  );
}
