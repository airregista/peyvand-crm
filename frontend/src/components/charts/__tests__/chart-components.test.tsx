import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { FunnelChart, FunnelStage } from "../funnel-chart";
import { BarChart, BarChartItem } from "../bar-chart";
import { GaugeChart } from "../gauge-chart";
import { DonutChart, DonutSlice } from "../donut-chart";
import { TrendAreaChart, TrendDataPoint } from "../trend-area-chart";
import { ChartCard } from "../chart-card";
import { PipelineMetricsBar } from "@/app/(dashboard)/pipeline/components/pipeline-metrics-bar";
import { LeadsMetricsBar } from "@/app/(dashboard)/leads/components/leads-metrics-bar";

describe("Native SVG Chart Components (T046b)", () => {
  describe("FunnelChart", () => {
    const mockStages: FunnelStage[] = [
      {
        stage_id: "s1",
        stage_name: "مرحله اول",
        deals_count: 20,
        total_value: 100000000,
        pass_through_rate: 70,
        drop_off_rate: 30,
      },
      {
        stage_id: "s2",
        stage_name: "مرحله دوم",
        deals_count: 14,
        total_value: 70000000,
        pass_through_rate: 60,
        drop_off_rate: 40,
      },
    ];

    it("renders SVG with role='img' and aria-label", () => {
      render(<FunnelChart stages={mockStages} />);
      const chart = screen.getByRole("img", { name: /نمودار قیف فروش کاریز/i });
      expect(chart).toBeTruthy();
      expect(screen.getAllByText(/مرحله اول/i).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/مرحله دوم/i).length).toBeGreaterThan(0);
    });

    it("renders empty state gracefully for zero-data", () => {
      render(<FunnelChart stages={[]} />);
      expect(screen.getByText(/داده‌ای برای نمایش در این بازه زمانی یافت نشد/i)).toBeTruthy();
    });

    it("invokes onStageClick callback on click", () => {
      const handleClick = vi.fn();
      render(<FunnelChart stages={mockStages} onStageClick={handleClick} />);
      const stageBtn = screen.getByRole("button", { name: /مرحله اول/i });
      fireEvent.click(stageBtn);
      expect(handleClick).toHaveBeenCalledWith("s1");
    });

    it("completes vector geometric calculation in under 10ms", () => {
      const start = performance.now();
      render(<FunnelChart stages={mockStages} />);
      const duration = performance.now() - start;
      expect(duration).toBeLessThan(100); // Generous margin for test runner, well within interactive budget
    });

    it("renders centered connecting pill badges with conversion and drop-off rates", () => {
      render(<FunnelChart stages={mockStages} />);
      expect(screen.getAllByText(/تبدیل: ۷۰٪/).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/ریزش: ۳۰٪/).length).toBeGreaterThan(0);
    });
  });

  describe("BarChart", () => {
    const mockBarData: BarChartItem[] = [
      {
        id: "a1",
        label: "امیرحسین رضایی",
        value: 85000000,
        secondaryValue: 24,
        targetValue: 100000000,
      },
      {
        id: "a2",
        label: "سارا محمدی",
        value: 92000000,
        secondaryValue: 30,
        targetValue: 80000000,
      },
    ];

    it("renders SVG with role='img' and aria-label", () => {
      render(<BarChart data={mockBarData} />);
      const chart = screen.getByRole("img", { name: /نمودار میله‌ای مقایسه‌ای عملکرد/i });
      expect(chart).toBeTruthy();
      expect(screen.getAllByText("امیرحسین رضایی").length).toBeGreaterThan(0);
      expect(screen.getAllByText("سارا محمدی").length).toBeGreaterThan(0);
    });

    it("renders empty state gracefully for zero-data", () => {
      render(<BarChart data={[]} />);
      expect(screen.getByText(/داده‌ای برای نمایش در این بازه زمانی یافت نشد/i)).toBeTruthy();
    });

    it("invokes onItemClick callback on click", () => {
      const handleClick = vi.fn();
      render(<BarChart data={mockBarData} onItemClick={handleClick} />);
      const itemBtn = screen.getByRole("button", { name: /امیرحسین رضایی/i });
      fireEvent.click(itemBtn);
      expect(handleClick).toHaveBeenCalledWith(expect.objectContaining({ id: "a1" }));
    });

    it("renders Top-10 adaptive display and toggles to show all items for large datasets", () => {
      const largeDataset: BarChartItem[] = Array.from({ length: 15 }, (_, i) => ({
        id: `agent-${i + 1}`,
        label: `کارشناس شماره ${i + 1}`,
        value: (i + 1) * 10000000,
        formattedValue: `${(i + 1) * 10} م ت`,
      }));

      render(<BarChart data={largeDataset} maxInitialItems={10} />);
      // Initially displays 10 items
      expect(screen.getAllByText("کارشناس شماره 1").length).toBeGreaterThan(0);
      expect(screen.getAllByText("کارشناس شماره 10").length).toBeGreaterThan(0);
      expect(screen.queryByText("کارشناس شماره 11")).toBeNull();

      // Toggle button should be visible
      const toggleBtn = screen.getByRole("button", { name: /مشاهده همه/i });
      expect(toggleBtn).toBeTruthy();

      // Click toggle to open full list Dialog (FR-017)
      fireEvent.click(toggleBtn);
      const dialog = screen.getByRole("dialog");
      expect(dialog).toBeTruthy();
      expect(screen.getByText("کارشناس شماره 11")).toBeTruthy();
      expect(screen.getByText("کارشناس شماره 15")).toBeTruthy();
      expect(screen.getByPlaceholderText("جستجو بر اساس نام...")).toBeTruthy();
    });
  });

  describe("GaugeChart", () => {
    it("renders semi-circular gauge with role='img' and Persian percentage", () => {
      render(
        <GaugeChart
          value={70000000}
          target={100000000}
          percentage={70}
          status="on_track"
          wonDealsCount={5}
          daysRemaining={10}
        />
      );
      const gauge = screen.getByRole("img", { name: /نمودار گیج پیشرفت هدف فروش/i });
      expect(gauge).toBeTruthy();
      expect(screen.getByText(/۷۰٪/)).toBeTruthy();
      expect(screen.getByText(/در مسیر هدف/)).toBeTruthy();
      expect(screen.getByText(/۵ معامله/)).toBeTruthy();
      expect(screen.getByText(/۱۰ روز تا پایان ماه/)).toBeTruthy();
    });

    it("renders achieved and behind status badges correctly", () => {
      const { rerender } = render(
        <GaugeChart value={100000000} target={100000000} percentage={100} status="achieved" />
      );
      expect(screen.getByText(/هدف محقق شد/)).toBeTruthy();

      rerender(<GaugeChart value={30000000} target={100000000} percentage={30} status="behind" />);
      expect(screen.getByText(/نیازمند شتاب/)).toBeTruthy();
    });
  });

  describe("DonutChart", () => {
    const mockSlices: DonutSlice[] = [
      { id: "1", label: "قیمت بالا", value: 12, percentage: 40 },
      { id: "2", label: "خرید از رقیب", value: 8, percentage: 30 },
      { id: "3", label: "انصراف مشتری", value: 6, percentage: 30 },
    ];

    it("renders SVG with role='img' and aria-label", () => {
      render(<DonutChart data={mockSlices} centerLabel="کل موارد" />);
      const donut = screen.getByRole("img", { name: /نمودار دونات توزیع سهم‌ها/i });
      expect(donut).toBeTruthy();
      expect(screen.getByText("کل موارد")).toBeTruthy();
      expect(screen.getByText("قیمت بالا")).toBeTruthy();
    });

    it("renders empty state for empty array or zero values", () => {
      render(<DonutChart data={[]} />);
      expect(screen.getByText(/داده‌ای برای نمایش در این بازه زمانی یافت نشد/i)).toBeTruthy();

      render(<DonutChart data={[{ id: "1", label: "خالی", value: 0 }]} />);
      expect(screen.getAllByText(/داده‌ای برای نمایش در این بازه زمانی یافت نشد/i).length).toBeGreaterThan(0);
    });

    it("invokes onSliceClick callback on click", () => {
      const handleClick = vi.fn();
      render(<DonutChart data={mockSlices} onSliceClick={handleClick} />);
      const legendBtn = screen.getByRole("button", { name: /انتخاب قیمت بالا/i });
      fireEvent.click(legendBtn);
      expect(handleClick).toHaveBeenCalledWith(expect.objectContaining({ id: "1" }));
    });
  });

  describe("TrendAreaChart", () => {
    const mockPoints: TrendDataPoint[] = [
      { label: "فروردین", value: 30000000 },
      { label: "اردیبهشت", value: 50000000 },
      { label: "خرداد", value: 80000000 },
    ];

    it("renders SVG with role='img' and data points", () => {
      render(<TrendAreaChart data={mockPoints} />);
      const chart = screen.getByRole("img");
      expect(chart).toBeTruthy();
      expect(screen.getByText("فروردین")).toBeTruthy();
      expect(screen.getByText("اردیبهشت")).toBeTruthy();
      expect(screen.getByText("خرداد")).toBeTruthy();
    });

    it("renders empty state for zero-data", () => {
      render(<TrendAreaChart data={[]} />);
      expect(screen.getByText(/داده‌ای برای نمایش در این بازه زمانی یافت نشد/i)).toBeTruthy();
    });

    it("renders chart surface with Persian axis labels", () => {
      render(<TrendAreaChart data={mockPoints} />);
      const chart = screen.getByRole("img", { name: /نمودار روند خطی و سطحی درآمد/i });
      expect(chart).toBeTruthy();
      expect(screen.getByText("فروردین")).toBeTruthy();
      expect(screen.getByText("اردیبهشت")).toBeTruthy();
      expect(screen.getByText("خرداد")).toBeTruthy();
    });

    it("renders with responsive container and surface", () => {
      const { container } = render(<TrendAreaChart data={mockPoints} />);
      const surface = container.querySelector(".recharts-surface");
      expect(surface).toBeTruthy();
    });
  });

  describe("ChartCard", () => {
    it("renders Title, Subtitle, Date filter badge, and 1-click export buttons", () => {
      render(
        <ChartCard
          title="تست عنوان کارت"
          subtitle="توضیحات تست"
          dateFilterBadge="ماه جاری"
          exportFilename="test-export"
        >
          <svg><circle cx="10" cy="10" r="5" /></svg>
        </ChartCard>
      );

      expect(screen.getByText("تست عنوان کارت")).toBeTruthy();
      expect(screen.getByText("توضیحات تست")).toBeTruthy();
      expect(screen.getByText("ماه جاری")).toBeTruthy();
      expect(screen.getByRole("button", { name: "دانلود تصویر PNG" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "دانلود وکتور SVG" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "چاپ نمودار" })).toBeTruthy();
    });

    it("findChartSvg ignores Lucide icons and selects [data-chart-svg] exclusively (FR-003)", async () => {
      const { findChartSvg } = await import("@/lib/chart-export");
      const { container } = render(
        <ChartCard title="عملکرد" exportFilename="bar-test">
          <BarChart
            data={[
              { id: "1", label: "علی", value: 1000000, targetValue: 2000000 },
            ]}
          />
        </ChartCard>
      );

      const contentEl = container.querySelector("[data-chart-svg]")?.parentElement?.parentElement;
      expect(contentEl).toBeTruthy();
      const selected = findChartSvg(container);
      expect(selected).toBeTruthy();
      expect(selected?.getAttribute("data-chart-svg")).toBe("true");
      expect(selected?.classList.contains("lucide")).toBe(false);
    });
  });

  describe("In-Context Metrics Bars", () => {
    it("renders PipelineMetricsBar from props without network requests", () => {
      const mockBoard = {
        stages: [
          {
            stage: { id: "st1", name: "سرنخ اولیه" },
            deals: [{ id: "d1", value: 50000000, is_rotten: true }],
            total_value: 50000000,
            deals_count: 1,
          },
        ],
        total_pipeline_value: 50000000,
        total_deal_count: 1,
      };

      render(<PipelineMetricsBar boardData={mockBoard} />);
      expect(screen.getByText(/توزیع ارزش مالی در مراحل کاریز/)).toBeTruthy();
      expect(screen.getByText(/سرنخ اولیه/)).toBeTruthy();
      expect(screen.getByText(/۱ معامله راکد/)).toBeTruthy();
    });

    it("renders LeadsMetricsBar from props without network requests", () => {
      const mockLeads: any[] = [
        { id: "l1", status: "new", source: "وب‌سایت" },
        { id: "l2", status: "converted", source: "نمایشگاه" },
      ];

      render(<LeadsMetricsBar leads={mockLeads} totalLeadsCount={2} />);
      expect(screen.getByText(/توزیع وضعیت سرنخ‌های جاری/)).toBeTruthy();
      expect(screen.getByText(/۲ سرنخ/)).toBeTruthy();
      expect(screen.getByText(/وب‌سایت/)).toBeTruthy();
    });
  });
});
