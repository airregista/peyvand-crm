"use client";

import React, { useState, useMemo } from "react";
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
  FileSpreadsheet,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, downloadBlob } from "@/lib/api";
import { formatMoney, toPersianDigits, formatThousands } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { ShamsiDatePicker } from "@/components/calendar/shamsi-date-picker";
import { PeyvandLogo } from "@/components/shared/peyvand-logo";
import { AccessRestrictedView } from "@/components/shared/access-restricted-view";
import { useToast } from "@/lib/use-toast";

export default function ReportingPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const isManagerOrAdmin =
    user?.role === "admin" || user?.role === "sales_manager";

  // Filter states (T073, T074)
  const [dateRangePreset, setDateRangePreset] = useState<string>("all");
  const [customFromDate, setCustomFromDate] = useState<Date | null>(null);
  const [customToDate, setCustomToDate] = useState<Date | null>(null);
  const [hideZeroActivity, setHideZeroActivity] = useState<boolean>(false);
  const [downloadingCsv, setDownloadingCsv] = useState<boolean>(false);

  // SVG Chart interactive point state
  const [hoveredPoint, setHoveredPoint] = useState<any | null>(null);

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

  // Queries
  const { data: kpiData, isLoading: loadingKpi } = useQuery({
    queryKey: ["reporting-kpi", fromDateStr, toDateStr],
    queryFn: () => {
      let url = "/reporting/kpi";
      const params = new URLSearchParams();
      if (fromDateStr) params.append("from_date", fromDateStr);
      if (toDateStr) params.append("to_date", toDateStr);
      const qs = params.toString();
      if (qs) url += `?${qs}`;
      return apiFetch<any>(url);
    },
    enabled: isManagerOrAdmin,
  });

  const { data: leaderboard, isLoading: loadingLeaderboard } = useQuery({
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

  if (!isManagerOrAdmin) {
    return (
      <AccessRestrictedView description="مشاهده آمار جامع فروش شرکت، درآمد کل و رتبه‌بندی عملکرد تیم فروش، منحصراً در اختیار مدیر فروش و مدیر سیستم است." />
    );
  }

  const handleExportCsv = async () => {
    setDownloadingCsv(true);
    try {
      let url = "/reporting/export";
      const params = new URLSearchParams();
      if (fromDateStr) params.append("from_date", fromDateStr);
      if (toDateStr) params.append("to_date", toDateStr);
      const qs = params.toString();
      if (qs) url += `?${qs}`;

      await downloadBlob(url, "peyvand_performance_report.csv");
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

  // SVG Chart Geometry
  const chartWidth = 600;
  const chartHeight = 220;
  const padLeft = 60;
  const padRight = 30;
  const padTop = 30;
  const padBottom = 40;
  const innerW = chartWidth - padLeft - padRight;
  const innerH = chartHeight - padTop - padBottom;

  const maxRevenue = Math.max(
    ...(monthlyTrend.map((m) => Number(m.won_revenue) || 0)),
    1000000
  );

  const points = monthlyTrend.map((m, idx) => {
    const x =
      padLeft + (monthlyTrend.length === 1 ? innerW / 2 : (idx / (monthlyTrend.length - 1)) * innerW);
    const rev = Number(m.won_revenue) || 0;
    const y = padTop + innerH - (rev / maxRevenue) * innerH;
    return { x, y, ...m };
  });

  const lineD =
    points.length === 0
      ? ""
      : points.length === 1
      ? `M ${points[0].x - 40} ${points[0].y} L ${points[0].x + 40} ${points[0].y}`
      : points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");

  const areaD =
    points.length <= 1
      ? ""
      : `${lineD} L ${points[points.length - 1].x} ${padTop + innerH} L ${points[0].x} ${
          padTop + innerH
        } Z`;

  return (
    <div className="space-y-6 font-vazirmatn text-start">
      {/* Print-Only Header per Spec 010 FR-010 */}
      <div className="hidden print:flex items-end justify-between border-b border-black pb-4 mb-6">
        <PeyvandLogo variant="mono-black" showWordmark size="xl" />
        <div className="text-left text-[10px] text-muted-foreground">
          <div>تاریخ چاپ: {toPersianDigits(new Date().toLocaleDateString("fa-IR"))}</div>
          <div>محرمانه - ویژه مدیران</div>
        </div>
      </div>

      {/* Page Header with Print & CSV Buttons (T075) */}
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

        <div className="flex items-center gap-2 print:hidden">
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

      {/* Date Range & Performance Filter Bar (T073, T074) */}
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
                  <SelectValue placeholder="انتخاب بازه تاریخی" />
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
            <label
              htmlFor="hide-zero-switch"
              className="text-xs font-bold text-foreground cursor-pointer select-none"
            >
              پنهان‌سازی کارشناسان بدون عملکرد
            </label>
          </div>
        </div>
      </Card>

      {/* KPI Cards Grid with Thousands Separators (T077) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 border-border bg-card space-y-2">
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
            از مجموع {formatThousands(kpiData?.won_deals_count || 0)} معامله برنده
          </p>
        </Card>

        <Card className="p-5 border-border bg-card space-y-2">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-bold">ارزش کل پایپ‌لاین</span>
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
        </Card>

        <Card className="p-5 border-border bg-card space-y-2">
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
        </Card>

        <Card className="p-5 border-border bg-card space-y-2">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-bold">مجموع مشتریان رسمی</span>
            <div className="h-8 w-8 rounded-xl bg-secondary text-secondary-foreground flex items-center justify-center">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="text-xl font-black text-foreground">
            {formatThousands(kpiData?.total_customers_count || 0)}
          </div>
          <p className="text-[11px] text-muted-foreground">
            و {formatThousands(kpiData?.active_leads_count || 0)} سرنخ در گردش
          </p>
        </Card>
      </div>

      {/* Monthly Sales Trend Chart wrapped in Card (T076) */}
      <Card className="p-6 border-border bg-card space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-black text-foreground">
              روند درآمد فروش محقق‌شده ماهانه
            </h2>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              نمودار روند معاملات برنده بر اساس ماه‌های سال
            </p>
          </div>
          <Badge variant="outline" className="text-xs font-bold">
            {toPersianDigits(monthlyTrend.length)} دوره ماهانه
          </Badge>
        </div>

        {monthlyTrend.length === 0 ? (
          <div className="text-center py-12 text-xs text-muted-foreground border border-dashed border-border rounded-2xl">
            داده‌ای برای نمایش روند فروش در این بازه زمانی وجود ندارد.
          </div>
        ) : (
          <div className="w-full relative">
            {/* Tooltip Overlay */}
            {hoveredPoint && (
              <div
                className="absolute z-20 pointer-events-none p-2 rounded-xl bg-popover text-popover-foreground border border-border shadow-md text-xs -translate-x-1/2 -translate-y-full mb-2"
                style={{
                  left: `${(hoveredPoint.x / chartWidth) * 100}%`,
                  top: `${(hoveredPoint.y / chartHeight) * 100}%`,
                }}
              >
                <div className="font-extrabold">{hoveredPoint.label}</div>
                <div className="text-primary font-black mt-0.5">
                  {formatMoney(hoveredPoint.won_revenue)}
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {formatThousands(hoveredPoint.won_deals_count)} معامله موفق
                </div>
              </div>
            )}

            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="w-full h-48 sm:h-60 overflow-visible"
              role="img"
              aria-label="نمودار روند فروش ماهانه"
            >
              {/* Grid Lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padTop + innerH * (1 - ratio);
                const val = maxRevenue * ratio;
                return (
                  <g key={ratio}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartWidth - padRight}
                      y2={y}
                      stroke="currentColor"
                      strokeDasharray="4 4"
                      className="text-border/60"
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="start"
                      className="text-[9px] fill-muted-foreground font-mono"
                    >
                      {formatThousands(Math.round(val / 1000000))}M
                    </text>
                  </g>
                );
              })}

              {/* Area */}
              {areaD && (
                <path d={areaD} fill="currentColor" className="text-primary/10" />
              )}

              {/* Line */}
              {lineD && (
                <path
                  d={lineD}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.5"
                  className="text-primary"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Data Points */}
              {points.map((p, idx) => (
                <g key={idx}>
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="5"
                    fill="currentColor"
                    className="text-background stroke-primary stroke-[3] cursor-pointer hover:scale-125 transition-transform"
                    onMouseEnter={() => setHoveredPoint(p)}
                    onMouseLeave={() => setHoveredPoint(null)}
                    onTouchStart={() => setHoveredPoint(p)}
                  />
                  {/* X Axis Label */}
                  <text
                    x={p.x}
                    y={chartHeight - 12}
                    textAnchor="middle"
                    className="text-[11px] fill-muted-foreground font-bold"
                  >
                    {p.label}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        )}
      </Card>

      {/* 4-Metric Leaderboard Table (100% shadcn Table Primitives per Principle II) */}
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
            </TableRow>
          </TableHeader>
          <TableBody>
            {loadingLeaderboard ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground">
                  در حال بارگذاری جدول عملکرد کارشناسان...
                </TableCell>
              </TableRow>
            ) : leaderboard?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground">
                  هیچ کارشناسی با شرایط فیلتر انتخاب‌شده یافت نشد.
                </TableCell>
              </TableRow>
            ) : (
              leaderboard?.map((agent: any, idx: number) => {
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
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
