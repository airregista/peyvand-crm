"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  TrendingUp,
  Users,
  Percent,
  Download,
  Printer,
  Calendar,
  Trophy,
  Filter,
  Kanban,
  Target,
  UserPlus,
  AlertTriangle,
  Radio,
  PauseCircle,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, downloadBlob } from "@/lib/api";
import { formatMoney, toPersianDigits, formatThousands } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ShamsiDatePicker } from "@/components/calendar/shamsi-date-picker";
import { PeyvandLogo } from "@/components/shared/peyvand-logo";
import { AccessRestrictedView } from "@/components/shared/access-restricted-view";
import { useToast } from "@/lib/use-toast";
import { useReportingStream } from "@/hooks/use-reporting-stream";
import { ChartCard } from "@/components/charts/chart-card";
import { FunnelChart, FunnelStage } from "@/components/charts/funnel-chart";
import { BarChart, BarChartItem } from "@/components/charts/bar-chart";
import { DonutChart, DonutSlice } from "@/components/charts/donut-chart";
import { TrendAreaChart, TrendDataPoint } from "@/components/charts/trend-area-chart";
import { EditUserQuotaDialog as EditUserQuotaModal } from "@/components/analytics/edit-user-quota-dialog";

export default function ReportingPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();

  // Mount real-time SSE stream hook with independent UI status & toggle (FR-048)
  const {
    status: streamStatus,
    enabled: streamEnabled,
    setEnabled: setStreamEnabled,
  } = useReportingStream();
  const [activeTab, setActiveTab] = useState<string>("pipeline");

  const isManagerOrAdmin =
    user?.role === "admin" || user?.role === "sales_manager";

  // Filter states
  const [dateRangePreset, setDateRangePreset] = useState<string>("all");
  const [customFromDate, setCustomFromDate] = useState<Date | null>(null);
  const [customToDate, setCustomToDate] = useState<Date | null>(null);
  const [hideZeroActivity, setHideZeroActivity] = useState<boolean>(false);
  const [downloadingCsv, setDownloadingCsv] = useState<boolean>(false);

  // Selected agent for quota modal
  const [selectedAgentForQuota, setSelectedAgentForQuota] = useState<{
    id: string;
    name: string;
    quota?: number | null;
  } | null>(null);

  const { fromDateStr, toDateStr } = useMemo(() => {
    const now = new Date();
    if (dateRangePreset === "today") {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
      return { fromDateStr: start.toISOString(), toDateStr: end.toISOString() };
    }
    if (dateRangePreset === "last7days") {
      const start = new Date(now.getTime() - 7 * 24 * 3600 * 1000);
      return { fromDateStr: start.toISOString(), toDateStr: now.toISOString() };
    }
    if (dateRangePreset === "current_month") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
      return { fromDateStr: start.toISOString(), toDateStr: now.toISOString() };
    }
    if (dateRangePreset === "custom") {
      return {
        fromDateStr: customFromDate ? customFromDate.toISOString() : undefined,
        toDateStr: customToDate ? customToDate.toISOString() : undefined,
      };
    }
    return { fromDateStr: undefined, toDateStr: undefined };
  }, [dateRangePreset, customFromDate, customToDate]);

  const buildQueryUrl = (base: string) => {
    const params = new URLSearchParams();
    if (fromDateStr) params.append("from_date", fromDateStr);
    if (toDateStr) params.append("to_date", toDateStr);
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  };

  // Queries
  const { data: kpiData, isLoading: loadingKpi } = useQuery({
    queryKey: ["reporting-kpi", fromDateStr, toDateStr],
    queryFn: () => apiFetch<any>(buildQueryUrl("/reporting/kpi")),
    enabled: isManagerOrAdmin,
  });

  const { data: leaderboard = [], isLoading: loadingLeaderboard } = useQuery<any[]>({
    queryKey: ["reporting-leaderboard", fromDateStr, toDateStr, hideZeroActivity],
    queryFn: () => {
      let url = "/reporting/agent-performance";
      const params = new URLSearchParams();
      if (fromDateStr) params.append("from_date", fromDateStr);
      if (toDateStr) params.append("to_date", toDateStr);
      if (hideZeroActivity) params.append("hide_zero_activity", "true");
      const qs = params.toString();
      if (qs) url += `?${qs}`;
      return apiFetch<any[]>(url);
    },
    enabled: isManagerOrAdmin,
  });

  const { data: funnelData } = useQuery<{ stages: FunnelStage[] }>({
    queryKey: ["reporting-funnel", fromDateStr, toDateStr],
    queryFn: () => apiFetch<any>(buildQueryUrl("/reporting/funnel")),
    enabled: isManagerOrAdmin,
  });

  const { data: lostReasons = [] } = useQuery<
    { reason: string; count: number; total_lost_value: number; percentage: number }[]
  >({
    queryKey: ["reporting-lost-reasons", fromDateStr, toDateStr],
    queryFn: () => apiFetch<any[]>(buildQueryUrl("/reporting/lost-reasons")),
    enabled: isManagerOrAdmin,
  });

  const { data: leadSources = [] } = useQuery<
    { source: string; total_leads: number; converted_leads: number; conversion_rate_percentage: number }[]
  >({
    queryKey: ["reporting-lead-sources", fromDateStr, toDateStr],
    queryFn: () => apiFetch<any[]>(buildQueryUrl("/reporting/lead-sources")),
    enabled: isManagerOrAdmin,
  });

  if (!isManagerOrAdmin) {
    return (
      <AccessRestrictedView description="مشاهده آمار جامع فروش شرکت، درآمد کل و رتبه‌بندی عملکرد تیم فروش، منحصراً در اختیار مدیر فروش و مدیر سیستم است." />
    );
  }

  const handleExportCsv = async () => {
    setDownloadingCsv(true);
    try {
      await downloadBlob(buildQueryUrl("/reporting/export"), "peyvand_performance_report.csv");
      toast({
        title: "فایل خروجی با موفقیت دانلود شد",
        description: "گزارش عملکرد کارشناسان با فرمت CSV ذخیره گردید.",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در دریافت خروجی CSV",
        description: err.message || "امکان دریافت فایل گزارش وجود ندارد.",
        variant: "destructive",
      });
    } finally {
      setDownloadingCsv(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const monthlyTrend: any[] = kpiData?.monthly_trend ?? [];

  // Transform monthly trend for TrendAreaChart
  const trendPoints: TrendDataPoint[] = monthlyTrend.map((m) => ({
    label: m.label || m.period,
    value: Number(m.won_revenue) || 0,
    formattedValue: formatMoney(m.won_revenue),
    rawDate: m.period,
  }));

  // Transform lost reasons for DonutChart
  const lostReasonSlices: DonutSlice[] = (Array.isArray(lostReasons) ? lostReasons : []).map((lr, idx) => ({
    id: `lost-${idx}`,
    label: lr.reason,
    value: lr.count,
    formattedValue: `${toPersianDigits(lr.count)} معامله (${formatMoney(lr.total_lost_value)})`,
    percentage: lr.percentage,
  }));

  // Transform lead sources for DonutChart
  const leadSourceSlices: DonutSlice[] = (Array.isArray(leadSources) ? leadSources : []).map((ls, idx) => ({
    id: `source-${idx}`,
    label: ls.source,
    value: ls.total_leads,
    formattedValue: `${toPersianDigits(ls.total_leads)} سرنخ (${toPersianDigits(ls.conversion_rate_percentage)}٪ تبدیل)`,
    percentage: ls.conversion_rate_percentage,
  }));

  // Transform leaderboard for BarChart
  const teamBarItems: BarChartItem[] = (Array.isArray(leaderboard) ? leaderboard : []).map((ag: any) => ({
    id: ag.agent_id,
    label: ag.full_name,
    value: ag.won_revenue || 0,
    secondaryValue: ag.completed_activities_count,
    targetValue: ag.monthly_quota,
    formattedValue: formatMoney(ag.won_revenue || 0),
  }));

  return (
    <div className="space-y-6 font-vazirmatn text-start select-none">
      {/* Print-Only Header per Spec */}
      <div className="hidden print:flex items-end justify-between border-b border-foreground pb-4 mb-6">
        <PeyvandLogo variant="mono-black" showWordmark size="xl" />
        <div className="text-end text-[10px] text-muted-foreground">
          <div>تاریخ چاپ: {toPersianDigits(new Date().toLocaleDateString("fa-IR"))}</div>
          <div>محرمانه - ویژه مدیران</div>
        </div>
      </div>

      {/* Page Header with Print & CSV Buttons */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-foreground tracking-tight flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-primary" />
            <span>داشبورد تحلیلی و گزارشات عملکرد مدیران</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            شاخص‌های کلیدی عملکرد (KPIs)، درآمد محقق‌شده و رتبه‌بندی ۴گانه کارشناسان فروش
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <div className="flex items-center gap-2 px-2.5 py-1 rounded-full border border-border bg-card">
            <Badge
              variant={
                !streamEnabled || streamStatus === "paused"
                  ? "secondary"
                  : streamStatus === "error"
                  ? "destructive"
                  : "success"
              }
              className="text-[11px] font-bold gap-1"
            >
              {streamEnabled && streamStatus !== "paused" ? (
                <Radio className="h-3 w-3" />
              ) : (
                <PauseCircle className="h-3 w-3" />
              )}
              <span>
                {!streamEnabled || streamStatus === "paused"
                  ? "به‌روزرسانی زنده متوقف"
                  : streamStatus === "connected"
                  ? "به‌روزرسانی زنده فعال"
                  : streamStatus === "error"
                  ? "اختلال در استریم زنده"
                  : "در حال اتصال زنده..."}
              </span>
            </Badge>
            <Switch
              id="live-stream-switch"
              checked={streamEnabled}
              onCheckedChange={setStreamEnabled}
              aria-label="کنترل استریم زنده گزارش"
            />
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={downloadingCsv}
            className="gap-1.5 text-xs font-bold"
          >
            <Download className="h-4 w-4 text-primary" />
            <span>{downloadingCsv ? "در حال دریافت..." : "خروجی CSV"}</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            className="gap-1.5 text-xs font-bold"
          >
            <Printer className="h-4 w-4" />
            <span>چاپ گزارش</span>
          </Button>

          <Badge variant="accent" className="text-xs font-black px-3 py-1">
            سطح: مدیران
          </Badge>
        </div>
      </div>

      {/* Date Range & Performance Filter Bar */}
      <Card className="p-4 border-border bg-card print:hidden">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
              <Calendar className="h-4 w-4 text-primary" />
              <span>بازه زمانی:</span>
            </div>

            <div className="w-44">
              <Select value={dateRangePreset} onValueChange={setDateRangePreset}>
                <SelectTrigger className="text-xs">
                  <SelectValue placeholder="انتخاب بازه تاریخی">
                    {({
                      all: "همه زمان‌ها",
                      today: "امروز",
                      last7days: "۷ روز اخیر",
                      current_month: "ماه جاری",
                      custom: "بازه سفارشی...",
                    } as Record<string, string>)[dateRangePreset] || "انتخاب بازه تاریخی"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="all">همه زمان‌ها</SelectItem>
                    <SelectItem value="today">امروز</SelectItem>
                    <SelectItem value="last7days">۷ روز اخیر</SelectItem>
                    <SelectItem value="current_month">ماه جاری</SelectItem>
                    <SelectItem value="custom">بازه سفارشی...</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            {dateRangePreset === "custom" && (
              <div className="flex flex-wrap items-center gap-2 pt-1 sm:pt-0">
                <div className="w-36">
                  <ShamsiDatePicker
                    value={customFromDate}
                    onChange={setCustomFromDate}
                    placeholder="از تاریخ..."
                  />
                </div>
                <span className="text-xs text-muted-foreground">تا</span>
                <div className="w-36">
                  <ShamsiDatePicker
                    value={customToDate}
                    onChange={setCustomToDate}
                    placeholder="تا تاریخ..."
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 pt-2 md:pt-0 border-t md:border-t-0 border-border">
            <Switch
              id="hide-zero-switch"
              checked={hideZeroActivity}
              onCheckedChange={setHideZeroActivity}
            />
            <Label
              htmlFor="hide-zero-switch"
              className="text-xs font-bold text-foreground cursor-pointer select-none"
            >
              پنهان‌سازی کارشناسان بدون عملکرد
            </Label>
          </div>
        </div>
      </Card>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 border-border bg-card space-y-2" aria-busy={loadingKpi}>
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-bold">فروش قطعی (Won)</span>
            <div className="h-8 w-8 rounded-xl bg-success/10 text-success flex items-center justify-center">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          {loadingKpi ? (
            <div className="space-y-2 py-1">
              <div className="h-7 w-28 rounded-lg bg-muted animate-pulse" />
              <div className="h-3 w-36 rounded bg-muted animate-pulse" />
            </div>
          ) : (
            <>
              <div className="text-xl font-black text-foreground">
                {formatMoney(kpiData?.total_won_revenue || 0)}
              </div>
              <p className="text-[11px] text-muted-foreground">
                از مجموع {formatThousands(kpiData?.won_deals_count || 0)} معامله برنده
              </p>
            </>
          )}
        </Card>

        <Card className="p-5 border-border bg-card space-y-2" aria-busy={loadingKpi}>
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-bold">ارزش کل پایپ‌لاین</span>
            <div className="h-8 w-8 rounded-xl bg-info/10 text-info flex items-center justify-center">
              <BarChart3 className="h-4 w-4" />
            </div>
          </div>
          {loadingKpi ? (
            <div className="space-y-2 py-1">
              <div className="h-7 w-28 rounded-lg bg-muted animate-pulse" />
              <div className="h-3 w-36 rounded bg-muted animate-pulse" />
            </div>
          ) : (
            <>
              <div className="text-xl font-black text-foreground">
                {formatMoney(kpiData?.total_pipeline_value || 0)}
              </div>
              <p className="text-[11px] text-muted-foreground">
                فرصت‌های باز در حال مذاکره
              </p>
            </>
          )}
        </Card>

        <Card className="p-5 border-border bg-card space-y-2" aria-busy={loadingKpi}>
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-bold">نرخ موفقیت (Win Rate)</span>
            <div className="h-8 w-8 rounded-xl bg-accent text-accent-foreground flex items-center justify-center">
              <Percent className="h-4 w-4" />
            </div>
          </div>
          {loadingKpi ? (
            <div className="space-y-2 py-1">
              <div className="h-7 w-16 rounded-lg bg-muted animate-pulse" />
              <div className="h-3 w-36 rounded bg-muted animate-pulse" />
            </div>
          ) : (
            <>
              <div className="text-xl font-black text-foreground">
                {toPersianDigits(kpiData?.win_rate_percentage || 0)}٪
              </div>
              <p className="text-[11px] text-muted-foreground">
                نسبت بردهای قطعی به کل پرونده‌ها
              </p>
            </>
          )}
        </Card>

        <Card className="p-5 border-border bg-card space-y-2" aria-busy={loadingKpi}>
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-bold">مجموع مشتریان رسمی</span>
            <div className="h-8 w-8 rounded-xl bg-secondary text-secondary-foreground flex items-center justify-center">
              <Users className="h-4 w-4" />
            </div>
          </div>
          {loadingKpi ? (
            <div className="space-y-2 py-1">
              <div className="h-7 w-16 rounded-lg bg-muted animate-pulse" />
              <div className="h-3 w-36 rounded bg-muted animate-pulse" />
            </div>
          ) : (
            <>
              <div className="text-xl font-black text-foreground">
                {formatThousands(kpiData?.total_customers_count || 0)}
              </div>
              <p className="text-[11px] text-muted-foreground">
                و {formatThousands(kpiData?.new_leads_count ?? kpiData?.active_leads_count ?? 0)} سرنخ جدید
              </p>
            </>
          )}
        </Card>
      </div>

      {/* Multi-Tab Analytics Center */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid grid-cols-3 max-w-xl">
          <TabsTrigger value="pipeline">تحلیل کاریز و فروش</TabsTrigger>
          <TabsTrigger value="team">عملکرد تیم و کارشناسان</TabsTrigger>
          <TabsTrigger value="leads">تحلیل سرنخ‌ها و بازاریابی</TabsTrigger>
        </TabsList>

        {/* Tab 1: Pipeline & Sales Analysis */}
        <TabsContent value="pipeline" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartCard
              title="قیف فروش کاریز"
              subtitle="تحلیل نرخ گذر و ریزش بین مراحل کاریز"
              exportFilename="reporting-sales-funnel"
            >
              <FunnelChart
                stages={funnelData?.stages || []}
                onStageClick={(stageId) => router.push(`/pipeline?stage_id=${stageId}`)}
              />
            </ChartCard>

            <ChartCard
              title="دلایل شکست معاملات (Lost Reasons)"
              subtitle="تفکیک علل باخت فرصت‌های فروش (کلیک برای فیلتر)"
              exportFilename="reporting-lost-reasons"
            >
              {activeTab === "pipeline" && (
                <DonutChart
                  data={lostReasonSlices}
                  centerLabel="کل باخت‌ها"
                  onSliceClick={(slice) =>
                    router.push(`/pipeline?status=lost&lost_reason=${encodeURIComponent(slice.label)}`)
                  }
                />
              )}
            </ChartCard>
          </div>

          {/* Monthly Trend Area Chart */}
          <ChartCard
            title="روند درآمد فروش محقق‌شده ماهانه"
            subtitle="نمودار روند معاملات برنده بر اساس ماه‌های سال"
            exportFilename="monthly-won-trend"
          >
            {activeTab === "pipeline" && (
              <TrendAreaChart
                data={trendPoints}
                primaryLabel="درآمد محقق‌شده"
                ariaLabel="نمودار روند فروش ماهانه"
              />
            )}
          </ChartCard>
        </TabsContent>

        {/* Tab 2: Team Performance & Leaderboard */}
        <TabsContent value="team" forceMount className="space-y-6 data-[state=inactive]:hidden">
          <ChartCard
            title="عملکرد مقایسه‌ای کارشناسان فروش"
            subtitle="مقایسه درآمد محقق‌شده و فعالیت‌ها"
            exportFilename="team-performance-bar"
          >
            <BarChart
              data={teamBarItems}
              primaryLabel="فروش محقق‌شده"
              secondaryLabel="فعالیت"
              onItemClick={(item) =>
                setSelectedAgentForQuota({
                  id: item.id,
                  name: item.label,
                  quota: item.targetValue,
                })
              }
            />
          </ChartCard>

          {/* Leaderboard Table with Quota Button */}
          <Card className="p-6 border-border bg-card space-y-4">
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

            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="text-start w-16">رتبه</TableHead>
                  <TableHead className="text-start">نام کارشناس فروش</TableHead>
                  <TableHead className="text-start">فروش قطعی (تومان)</TableHead>
                  <TableHead className="text-start">تعداد معامله موفق</TableHead>
                  <TableHead className="text-start">درصد موفقیت (Win Rate)</TableHead>
                  <TableHead className="text-start">فعالیت‌های تکمیل‌شده</TableHead>
                  <TableHead className="text-start w-32">سهمیه فروش</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingLeaderboard ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-xs text-muted-foreground">
                      در حال بارگذاری جدول عملکرد کارشناسان...
                    </TableCell>
                  </TableRow>
                ) : !Array.isArray(leaderboard) || leaderboard.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-xs text-muted-foreground">
                      هیچ کارشناسی با شرایط فیلتر انتخاب‌شده یافت نشد.
                    </TableCell>
                  </TableRow>
                ) : (
                  leaderboard.map((agent: any, idx: number) => {
                    const rank = idx + 1;
                    const badgeBg =
                      rank === 1
                        ? "bg-warning/20 text-warning"
                        : rank === 2
                        ? "bg-muted text-muted-foreground"
                        : rank === 3
                        ? "bg-warning/15 text-warning"
                        : "bg-muted text-muted-foreground";

                    return (
                      <TableRow key={agent.agent_id} className="hover:bg-muted/20">
                        <TableCell className="text-start font-bold">
                          <span
                            className={`h-7 w-7 rounded-xl font-black inline-flex items-center justify-center text-xs ${badgeBg}`}
                          >
                            {toPersianDigits(rank)}
                          </span>
                        </TableCell>
                        <TableCell className="text-start font-extrabold text-foreground">
                          {agent.full_name}
                        </TableCell>
                        <TableCell className="text-start font-black text-foreground">
                          {formatMoney(agent.won_revenue)}
                        </TableCell>
                        <TableCell className="text-start text-muted-foreground font-bold">
                          {formatThousands(agent.won_deals_count)} معامله
                        </TableCell>
                        <TableCell className="text-start">
                          <span className="font-extrabold text-success">
                            {toPersianDigits(agent.win_rate_percentage)}٪
                          </span>
                        </TableCell>
                        <TableCell className="text-start font-bold text-muted-foreground">
                          {formatThousands(agent.completed_activities_count)} وظیفه
                        </TableCell>
                        <TableCell className="text-start">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setSelectedAgentForQuota({
                                id: agent.agent_id,
                                name: agent.full_name,
                                quota: agent.monthly_quota,
                              })
                            }
                            className="h-8 text-xs gap-1 font-bold"
                          >
                            <Target className="h-3.5 w-3.5 text-primary" />
                            <span>
                              {agent.monthly_quota ? formatMoney(agent.monthly_quota) : "تنظیم سهمیه"}
                            </span>
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* Tab 3: Lead Sources & Marketing Analysis */}
        <TabsContent value="leads" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartCard
              title="توزیع منابع ورودی سرنخ‌ها"
              subtitle="سهم هر کانال بازاریابی از کل سرنخ‌ها"
              exportFilename="lead-sources-donut"
            >
              {activeTab === "leads" && (
                <DonutChart
                  data={leadSourceSlices}
                  centerLabel="کل سرنخ‌ها"
                  onSliceClick={(slice) =>
                    router.push(`/leads?source=${encodeURIComponent(slice.label)}`)
                  }
                />
              )}
            </ChartCard>

            <Card className="p-6 border-border bg-card space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserPlus className="h-5 w-5 text-primary" />
                  <h3 className="text-sm font-bold text-foreground">
                    نرخ تبدیل سرنخ‌ها بر اساس منبع
                  </h3>
                </div>
              </div>

              <div className="space-y-3">
                {!Array.isArray(leadSources) || leadSources.length === 0 ? (
                  <div className="text-center py-8 text-xs text-muted-foreground">
                    داده‌ای برای منابع سرنخ ثبت نشده است.
                  </div>
                ) : (
                  leadSources.map((ls, idx) => (
                    <div
                      key={idx}
                      onClick={() => router.push(`/leads?source=${encodeURIComponent(ls.source)}`)}
                      className="p-3.5 rounded-2xl bg-muted/30 border border-border/50 hover:bg-muted/50 cursor-pointer transition-colors flex items-center justify-between text-xs"
                    >
                      <div className="space-y-0.5">
                        <span className="font-bold text-foreground block">{ls.source}</span>
                        <span className="text-[11px] text-muted-foreground">
                          {toPersianDigits(ls.converted_leads)} تبدیل از {toPersianDigits(ls.total_leads)} سرنخ
                        </span>
                      </div>
                      <Badge variant="accent" className="font-bold text-xs">
                        {toPersianDigits(ls.conversion_rate_percentage)}٪ تبدیل
                      </Badge>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Quota Modal */}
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
