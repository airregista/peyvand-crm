"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  ShieldCheck,
  CheckCircle2,
  ChevronLeft,
  Trophy,
  AlertTriangle,
  Activity,
  Target,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { formatMoney, toPersianDigits, formatThousands } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { statusLabelMap, roleLabelMap } from "@/lib/label-maps";
import { DASHBOARD_LEADS_PAGE_SIZE } from "@/lib/constants";
import { useReportingStream } from "@/hooks/use-reporting-stream";
import { ChartCard } from "@/components/charts/chart-card";
import { FunnelChart, FunnelStage } from "@/components/charts/funnel-chart";
import { BarChart, BarChartItem } from "@/components/charts/bar-chart";
import { GaugeChart } from "@/components/charts/gauge-chart";
import { DonutChart, DonutSlice } from "@/components/charts/donut-chart";
import { TrendAreaChart, TrendDataPoint } from "@/components/charts/trend-area-chart";
import { EditUserQuotaDialog as EditUserQuotaModal } from "@/components/analytics/edit-user-quota-dialog";

const activityTypeMap: Record<string, string> = {
  call: "تماس تلفنی",
  meeting: "جلسه حضوری",
  task: "وظیفه پیگیری",
  email: "ارسال ایمیل",
  note: "یادداشت",
};

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuth();

  // Mount real-time SSE stream hook to keep charts fresh
  useReportingStream();

  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [selectedAgentForQuota, setSelectedAgentForQuota] = useState<{
    id: string;
    name: string;
    quota?: number | null;
  } | null>(null);

  const isAdmin = user?.role === "admin";
  const isManager = user?.role === "sales_manager";
  const isAgent = user?.role === "sales_agent" || (!isAdmin && !isManager);

  // Common quick queries
  const { data: boardData, isLoading: loadingBoard } = useQuery({
    queryKey: ["pipeline-board"],
    queryFn: () => apiFetch<any>("/deals/board"),
  });

  const { data: wonBoardData, isLoading: loadingWonBoard } = useQuery({
    queryKey: ["won-deals-metric", user?.role, user?.id],
    queryFn: () => apiFetch<any>("/deals/board?status=won"),
  });

  const { data: leadsData, isLoading: loadingLeads } = useQuery({
    queryKey: ["leads-quick"],
    queryFn: () => apiFetch<any>(`/leads?page=1&page_size=${DASHBOARD_LEADS_PAGE_SIZE}`),
  });

  const { data: newLeadsData, isLoading: loadingNewLeads } = useQuery({
    queryKey: ["leads-new-count"],
    queryFn: () => apiFetch<any>("/leads?status=new&page=1&page_size=1"),
  });

  const { data: activitiesData, isLoading: loadingActivities } = useQuery({
    queryKey: ["activities-quick"],
    queryFn: () => apiFetch<any>("/activities?is_done=false"),
  });

  // Manager & Admin queries
  const { data: funnelData, isLoading: loadingFunnel } = useQuery<{ stages: FunnelStage[] }>({
    queryKey: ["reporting-funnel"],
    queryFn: () => apiFetch<any>("/reporting/funnel"),
    enabled: isAdmin || isManager,
  });

  const { data: pipelineHealth } = useQuery<{
    total_open_deals: number;
    total_rotten_deals: number;
    total_rotten_value: number;
  }>({
    queryKey: ["reporting-pipeline-health"],
    queryFn: () => apiFetch<any>("/reporting/pipeline-health"),
    enabled: isAdmin || isManager,
  });

  const { data: teamPerformance = [], isLoading: loadingTeam } = useQuery<any[]>({
    queryKey: ["reporting-team-performance"],
    queryFn: () => apiFetch<any[]>("/reporting/team-performance"),
    enabled: isAdmin || isManager,
  });

  // Admin Executive metrics query
  const { data: adminExecutive, isLoading: loadingAdminExec } = useQuery<{
    total_won_revenue_ytd: number;
    total_open_pipeline_value: number;
    active_users_7d_count: number;
    system_health_status: "healthy" | "warning" | "critical";
    monthly_trends: {
      month_name: string;
      year_month: string;
      revenue: number;
      cumulative_revenue: number;
      deals_count: number;
    }[];
    user_adoption: {
      user_id: string;
      full_name: string;
      role: string;
      actions_count_7d: number;
    }[];
  }>({
    queryKey: ["reporting-admin-executive"],
    queryFn: () => apiFetch<any>("/reporting/admin-executive"),
    enabled: isAdmin,
  });

  // Agent-specific queries
  const { data: personalTarget, isLoading: loadingPersonalTarget } = useQuery<{
    user_id: string;
    full_name: string;
    monthly_quota: number;
    is_custom_quota: boolean;
    won_revenue: number;
    won_deals_count: number;
    target_progress_percentage: number;
    days_remaining: number;
    status: "achieved" | "on_track" | "behind";
  }>({
    queryKey: ["reporting-personal-target", user?.id],
    queryFn: () => apiFetch<any>("/reporting/personal-target"),
    enabled: isAgent,
  });

  const { data: agentActivities, isLoading: loadingAgentActivities } = useQuery<{
    user_id: string;
    full_name: string;
    calls_count: number;
    meetings_count: number;
    tasks_count: number;
    notes_count: number;
    total_completed: number;
    total_overdue: number;
  }>({
    queryKey: ["reporting-activity-breakdown", user?.id],
    queryFn: () => apiFetch<any>("/reporting/my-activity-breakdown"),
    enabled: isAgent,
  });

  const activities = activitiesData?.items ?? [];

  // Transform team performance for BarChart
  const teamBarItems: BarChartItem[] = (teamPerformance || []).map((tp: any) => ({
    id: tp.user_id,
    label: tp.full_name,
    value: tp.won_revenue || 0,
    secondaryValue: tp.activities_count,
    targetValue: tp.monthly_quota,
    formattedValue: formatMoney(tp.won_revenue || 0),
  }));

  // Transform agent's board data for DonutChart — board rows are {stage, deals,...}
  const agentDonutSlices: DonutSlice[] = (boardData?.stages || []).map((st: any) => ({
    id: st.stage?.id || st.id,
    label: st.stage?.title || st.name,
    value: st.deal_count || st.deals_count || (st.deals ? st.deals.length : 0),
    formattedValue: `${toPersianDigits(st.deal_count || st.deals_count || (st.deals ? st.deals.length : 0))} فرصت`,
  }));

  // Transform admin monthly trend for TrendAreaChart
  const adminTrendPoints: TrendDataPoint[] = (adminExecutive?.monthly_trends || []).map((t) => ({
    label: t.month_name,
    value: t.revenue,
    secondaryValue: t.cumulative_revenue,
    rawDate: t.year_month,
  }));

  // Transform admin user adoption for BarChart
  const adminAdoptionItems: BarChartItem[] = (adminExecutive?.user_adoption || []).map((u) => ({
    id: u.user_id,
    label: u.full_name,
    value: u.actions_count_7d,
    formattedValue: `${toPersianDigits(u.actions_count_7d)} اقدام`,
  }));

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

        <div className="relative z-10 flex items-center gap-2 flex-wrap">
          <Popover open={quickMenuOpen} onOpenChange={setQuickMenuOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant="accent"
                aria-label="ایجاد سریع مورد جدید"
                className="gap-1.5 min-h-[36px]"
              >
                <Plus className="h-4 w-4" />
                <span>سریع جدید</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-48 p-1.5 font-vazirmatn" dir="rtl">
              <div className="flex flex-col gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start gap-2 text-xs font-bold"
                  onClick={() => {
                    setQuickMenuOpen(false);
                    router.push("/leads");
                  }}
                >
                  <UserPlus className="h-3.5 w-3.5 text-primary" />
                  <span>سرنخ جدید</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start gap-2 text-xs font-bold"
                  onClick={() => {
                    setQuickMenuOpen(false);
                    router.push("/pipeline");
                  }}
                >
                  <Kanban className="h-3.5 w-3.5 text-primary" />
                  <span>معامله جدید</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start gap-2 text-xs font-bold"
                  onClick={() => {
                    setQuickMenuOpen(false);
                    router.push("/calendar");
                  }}
                >
                  <Calendar className="h-3.5 w-3.5 text-primary" />
                  <span>فعالیت جدید</span>
                </Button>
              </div>
            </PopoverContent>
          </Popover>

          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1.5 min-h-[36px]"
            aria-label="مشاهده پایپ‌لاین"
            onClick={() => router.push("/pipeline")}
          >
            <Kanban className="h-4 w-4" />
            <span>مشاهده پایپ‌لاین</span>
          </Button>
        </div>
      </div>

      {/* Admin Executive Health Status Card */}
      {isAdmin && adminExecutive && (
        <div className="p-4 sm:p-5 rounded-2xl bg-card border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-foreground">وضعیت سلامت عمومی پلتفرم</span>
                {adminExecutive.system_health_status === "healthy" ? (
                  <Badge variant="success" className="font-bold text-[11px]">
                    مطلوب و فعال
                  </Badge>
                ) : adminExecutive.system_health_status === "warning" ? (
                  <Badge variant="warning" className="font-bold text-[11px]">
                    هشدار رکود معاملات
                  </Badge>
                ) : (
                  <Badge variant="destructive" className="font-bold text-[11px]">
                    وضعیت بحرانی
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                تعداد کاربران فعال در ۷ روز اخیر: {toPersianDigits(adminExecutive.active_users_7d_count)} کاربر
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link href="/admin/settings#quota">
              <Button variant="outline" size="sm" className="text-xs font-bold">
                تنظیمات سهمیه شرکت
              </Button>
            </Link>
          </div>
        </div>
      )}

      {/* Rotting Deals Alert for Managers / Admins */}
      {(isManager || isAdmin) && pipelineHealth && pipelineHealth.total_rotten_deals > 0 && (
        <div className="p-4 rounded-2xl bg-destructive/10 border border-destructive/30 flex items-center justify-between gap-3 text-destructive">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span className="text-xs sm:text-sm font-bold">
              {toPersianDigits(pipelineHealth.total_rotten_deals)} فرصت فروش فرسوده و راکد به ارزش{" "}
              {formatMoney(pipelineHealth.total_rotten_value)} شناسایی شده است.
            </span>
          </div>
          <Link href="/pipeline">
            <Button size="sm" variant="destructive" className="h-8 text-xs font-bold">
              بررسی معاملات راکد
            </Button>
          </Link>
        </div>
      )}

      {/* Quick Metric Cards (Role Adaptive) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {isAgent ? (
          /* Agent Isolated Metrics - No company financials */
          <>
            <div className="p-5 rounded-3xl border border-border bg-card space-y-2" aria-busy={loadingPersonalTarget}>
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs font-bold">معاملات موفق من</span>
                <div className="h-8 w-8 rounded-xl bg-success/10 text-success flex items-center justify-center">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
              </div>
              {loadingPersonalTarget ? (
                <div className="space-y-2 py-1" data-testid="kpi-skeleton">
                  <div className="h-7 w-28 rounded-lg bg-muted animate-pulse" />
                  <div className="h-3 w-36 rounded bg-muted animate-pulse" />
                </div>
              ) : (
                <>
                  <div className="text-xl font-black text-foreground">
                    {formatMoney(personalTarget?.won_revenue || 0)}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {toPersianDigits(personalTarget?.won_deals_count || 0)} معامله برنده در ماه جاری
                  </p>
                </>
              )}
            </div>

            <div className="p-5 rounded-3xl border border-border bg-card space-y-2" aria-busy={loadingPersonalTarget}>
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs font-bold">سهمیه تارگت من</span>
                <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <Target className="h-4 w-4" />
                </div>
              </div>
              {loadingPersonalTarget ? (
                <div className="space-y-2 py-1">
                  <div className="h-7 w-28 rounded-lg bg-muted animate-pulse" />
                  <div className="h-3 w-24 rounded bg-muted animate-pulse" />
                </div>
              ) : (
                <>
                  <div className="text-xl font-black text-foreground">
                    {formatMoney(personalTarget?.monthly_quota || 0)}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    تحقق: {toPersianDigits(Math.round(personalTarget?.target_progress_percentage || 0))}٪
                  </p>
                </>
              )}
            </div>
          </>
        ) : (
          /* Manager / Admin Metrics */
          <>
            <div className="p-5 rounded-3xl border border-border bg-card space-y-2" aria-busy={loadingBoard}>
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs font-bold">ارزش کل پایپ‌لاین</span>
                <div className="h-8 w-8 rounded-xl bg-accent text-accent-foreground flex items-center justify-center">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              {loadingBoard ? (
                <div className="space-y-2 py-1" data-testid="kpi-skeleton">
                  <div className="h-7 w-32 rounded-lg bg-muted animate-pulse" />
                  <div className="h-3 w-28 rounded bg-muted animate-pulse" />
                </div>
              ) : (
                <>
                  <div className="text-xl font-black text-foreground">
                    {formatMoney(boardData?.total_pipeline_value || 0)}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {formatThousands(boardData?.total_deal_count || 0)} فرصت فروش در جریان
                  </p>
                </>
              )}
            </div>

            <div className="p-5 rounded-3xl border border-border bg-card space-y-2" aria-busy={loadingWonBoard}>
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs font-bold">فروش موفق کل تیم</span>
                <div className="h-8 w-8 rounded-xl bg-accent text-accent-foreground flex items-center justify-center">
                  <Trophy className="h-4 w-4" />
                </div>
              </div>
              {loadingWonBoard ? (
                <div className="space-y-2 py-1">
                  <div className="h-7 w-32 rounded-lg bg-muted animate-pulse" />
                  <div className="h-3 w-28 rounded bg-muted animate-pulse" />
                </div>
              ) : (
                <>
                  <div className="text-xl font-black text-foreground">
                    {formatMoney(wonBoardData?.total_pipeline_value || 0)}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {formatThousands(wonBoardData?.total_deal_count || 0)} معامله موفق ثبت‌شده
                  </p>
                </>
              )}
            </div>
          </>
        )}

        <div className="p-5 rounded-3xl border border-border bg-card space-y-2" aria-busy={loadingNewLeads}>
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-bold">سرنخ‌های جدید</span>
            <div className="h-8 w-8 rounded-xl bg-info/10 text-info flex items-center justify-center">
              <UserPlus className="h-4 w-4" />
            </div>
          </div>
          {loadingNewLeads ? (
            <div className="space-y-2 py-1">
              <div className="h-7 w-16 rounded-lg bg-muted animate-pulse" />
              <div className="h-3 w-36 rounded bg-muted animate-pulse" />
            </div>
          ) : (
            <>
              <div className="text-xl font-black text-foreground">
                {formatThousands(newLeadsData?.total || 0)}
              </div>
              <p className="text-[11px] text-muted-foreground">
                در انتظار پیگیری و واجد شرایط‌سازی
              </p>
            </>
          )}
        </div>

        <div className="p-5 rounded-3xl border border-border bg-card space-y-2" aria-busy={loadingActivities}>
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-bold">وظایف در انتظار انجام</span>
            <div className="h-8 w-8 rounded-xl bg-warning/10 text-warning flex items-center justify-center">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          {loadingActivities ? (
            <div className="space-y-2 py-1">
              <div className="h-7 w-16 rounded-lg bg-muted animate-pulse" />
              <div className="h-3 w-32 rounded bg-muted animate-pulse" />
            </div>
          ) : (
            <>
              <div className="text-xl font-black text-foreground">
                {formatThousands(activities.length || 0)}
              </div>
              <p className="text-[11px] text-muted-foreground">
                تماس‌ها و جلسات تقویم کاری
              </p>
            </>
          )}
        </div>
      </div>

      {/* Role Adaptive Visual Charts Section */}
      {isAgent && personalTarget && (
        /* Agent View: Target Progress Gauge & My Deals Donut & Activities */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ChartCard
            title="هدف فروش ماهانه من"
            subtitle="پیشرفت نسبت به سهمیه تعیین‌شده ماه جاری"
            exportFilename="my-target-gauge"
          >
            <GaugeChart
              value={personalTarget.won_revenue}
              target={personalTarget.monthly_quota}
              percentage={personalTarget.target_progress_percentage}
              status={personalTarget.status}
              wonDealsCount={personalTarget.won_deals_count}
              daysRemaining={personalTarget.days_remaining}
            />
          </ChartCard>

          <ChartCard
            title="توزیع فرصت‌های من در کاریز"
            subtitle="تعداد معاملات در مراحل مختلف کاریز"
            exportFilename="my-deals-distribution"
          >
            {loadingBoard ? (
              <div className="h-56 rounded-2xl bg-muted/50 animate-pulse" />
            ) : (
              <DonutChart
                data={agentDonutSlices}
                centerLabel="فرصت‌های من"
                centerValue={boardData?.total_deal_count || 0}
                onSliceClick={(slice) => router.push(`/pipeline?stage_id=${slice.id}`)}
              />
            )}
          </ChartCard>
        </div>
      )}

      {/* Agent Activity Breakdown Cards */}
      {isAgent && agentActivities && (
        <div className="p-6 rounded-3xl border border-border bg-card space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-extrabold text-foreground flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                <span>خلاصه فعالیت‌های کاری من در ماه جاری</span>
              </h3>
              <Badge variant="outline" className="text-xs">
                مجموع انجام‌شده: {toPersianDigits(agentActivities.total_completed)}
              </Badge>
            </div>
            {/* FR-008 / US2-AC3: overdue tasks surfaced visually */}
            {agentActivities.total_overdue > 0 && (
              <Badge variant="destructive" className="text-xs font-bold gap-1">
                <Clock className="h-3 w-3" />
                {toPersianDigits(agentActivities.total_overdue)} مورد موعدگذشته
              </Badge>
            )}
          </div>

          {/* Bar-chart breakdown per FR-008 (type counts + completion status) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ChartCard
              title="تفکیک فعالیت‌های من"
              subtitle="حجم هر نوع فعالیت در ماه جاری"
              exportFilename="my-activity-breakdown"
            >
              <BarChart
                data={[
                  { id: "calls", label: "تماس‌های تلفنی", value: agentActivities.calls_count, formattedValue: toPersianDigits(agentActivities.calls_count) },
                  { id: "meetings", label: "جلسات حضوری", value: agentActivities.meetings_count, formattedValue: toPersianDigits(agentActivities.meetings_count) },
                  { id: "tasks", label: "وظایف پیگیری", value: agentActivities.tasks_count, formattedValue: toPersianDigits(agentActivities.tasks_count) },
                  { id: "notes", label: "یادداشت‌ها", value: agentActivities.notes_count, formattedValue: toPersianDigits(agentActivities.notes_count) },
                ]}
                primaryLabel="تعداد"
                dialogTitle="تفکیک کامل فعالیت‌های من"
              />
            </ChartCard>

            <ChartCard
              title="وضعیت انجام فعالیت‌ها"
              subtitle="انجام‌شده در برابر موعدگذشته"
              exportFilename="my-activity-status"
            >
              <BarChart
                data={[
                  { id: "completed", label: "انجام‌شده", value: agentActivities.total_completed, formattedValue: toPersianDigits(agentActivities.total_completed) },
                  { id: "overdue", label: "موعدگذشته", value: agentActivities.total_overdue, formattedValue: toPersianDigits(agentActivities.total_overdue) },
                ]}
                primaryLabel="تعداد"
                dialogTitle="وضعیت کامل انجام فعالیت‌ها"
              />
            </ChartCard>
          </div>
        </div>
      )}

      {/* Admin Executive View: Cumulative Revenue Trend & User Adoption */}
      {isAdmin && adminExecutive && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ChartCard
            title="روند تجمعی درآمد سالانه شرکت (YTD)"
            subtitle="درآمد ماهانه به همراه درآمد انباشته از ابتدای سال"
            exportFilename="annual-revenue-trend"
          >
            <TrendAreaChart
              data={adminTrendPoints}
              primaryLabel="درآمد ماه"
              secondaryLabel="درآمد تجمعی"
            />
          </ChartCard>

          <ChartCard
            title="مشارکت و اقدامات کاربران (۷ روز اخیر)"
            subtitle="تعداد فعالیت‌ها و عملیات ثبت‌شده توسط کارشناسان"
            exportFilename="user-adoption-chart"
          >
            {loadingAdminExec ? (
              <div className="h-56 rounded-2xl bg-muted/50 animate-pulse" />
            ) : (
              <BarChart
                data={adminAdoptionItems}
                primaryLabel="تعداد اقدامات"
                dialogTitle="فهرست کامل مشارکت کاربران"
              />
            )}
          </ChartCard>
        </div>
      )}

      {/* Manager / Admin View: Funnel & Team Performance */}
      {(isManager || isAdmin) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ChartCard
            title="قیف فروش کاریز"
            subtitle="تحلیل نرخ گذر و ریزش بین مراحل (کلیک برای فیلتر معاملات)"
            exportFilename="sales-funnel"
          >
            {loadingFunnel ? (
              <div className="h-56 rounded-2xl bg-muted/50 animate-pulse" />
            ) : (
              <FunnelChart
                stages={funnelData?.stages || []}
                onStageClick={(stageId) => router.push(`/pipeline?stage_id=${stageId}`)}
              />
            )}
          </ChartCard>

          <ChartCard
            title="عملکرد مقایسه‌ای کارشناسان فروش"
            subtitle="درآمد محقق‌شده و تعداد فعالیت‌ها (کلیک برای تنظیم سهمیه)"
            exportFilename="team-performance"
          >
            {loadingTeam ? (
              <div className="h-56 rounded-2xl bg-muted/50 animate-pulse" />
            ) : (
              <BarChart
                data={teamBarItems}
                primaryLabel="فروش محقق‌شده"
                secondaryLabel="فعالیت"
                dialogTitle="عملکرد کامل کارشناسان فروش"
                onItemClick={(item) =>
                  setSelectedAgentForQuota({
                    id: item.id,
                    name: item.label,
                    quota: item.targetValue,
                  })
                }
              />
            )}
          </ChartCard>
        </div>
      )}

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
            {loadingLeads ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <div key={`lead-skel-${idx}`} className="h-14 rounded-2xl bg-muted/50 animate-pulse" />
              ))
            ) : leadsData?.items?.length === 0 ? (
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
            {loadingActivities ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <div key={`act-skel-${idx}`} className="h-14 rounded-2xl bg-muted/50 animate-pulse" />
              ))
            ) : activities.length === 0 ? (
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

      {/* Modal to edit agent quota from dashboard (for manager/admin) */}
      {selectedAgentForQuota && (
        <EditUserQuotaModal
          open={!!selectedAgentForQuota}
          onOpenChange={(open) => !open && setSelectedAgentForQuota(null)}
          userId={selectedAgentForQuota.id}
          userName={selectedAgentForQuota.name}
          currentQuota={selectedAgentForQuota.quota}
        />
      )}
    </div>
  );
}
