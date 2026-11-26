import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ReportingPage from "../page";

const mockApiFetch = vi.fn();
const mockDownloadBlob = vi.fn();
vi.mock("@/lib/api", () => ({
  apiFetch: (...args: any[]) => mockApiFetch(...args),
  downloadBlob: (...args: any[]) => mockDownloadBlob(...args),
  getApiErrorMessage: vi.fn((err, fallback) => err?.detail || fallback),
}));

let mockUser: any = { id: "admin-1", role: "admin", fullName: "مدیر ارشد" };
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    user: mockUser,
  }),
}));

vi.mock("@/lib/use-toast", () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
}

describe("ReportingPage (T073-T077)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser = { id: "admin-1", role: "admin", fullName: "مدیر ارشد" };
  });

  const mockKpiData = {
    total_won_revenue: 1450000000.0,
    total_pipeline_value: 736000000.0,
    won_deals_count: 14,
    lost_deals_count: 5,
    win_rate_percentage: 73.7,
    active_leads_count: 28,
    total_customers_count: 14535,
    monthly_trend: [
      { period: "2026-09", label: "شهریور", won_revenue: 920000000.0, won_deals_count: 9 },
      { period: "2026-10", label: "مهر", won_revenue: 1150000000.0, won_deals_count: 11 },
      { period: "2026-11", label: "آبان", won_revenue: 1450000000.0, won_deals_count: 14 },
    ],
  };

  const mockLeaderboard = [
    {
      agent_id: "agent-1",
      full_name: "امیرحسین رضایی",
      phone: "09121111111",
      won_revenue: 850000000.0,
      won_deals_count: 8,
      win_rate_percentage: 80.0,
      completed_activities_count: 24,
    },
  ];

  it("renders KPI cards, date range filter, export buttons, and leaderboard with thousands separator", async () => {
    mockApiFetch.mockImplementation((url: string) => {
      if (url.includes("/reporting/kpi")) return Promise.resolve(mockKpiData);
      if (url.includes("/reporting/agent-performance")) return Promise.resolve(mockLeaderboard);
      if (url.includes("/reporting/funnel")) return Promise.resolve({ stages: [] });
      if (url.includes("/reporting/lost-reasons")) return Promise.resolve([]);
      if (url.includes("/reporting/lead-sources")) return Promise.resolve([]);
      return Promise.resolve({});
    });

    renderWithClient(<ReportingPage />);

    expect(screen.getByText("داشبورد تحلیلی و گزارشات عملکرد مدیران")).toBeTruthy();
    expect(screen.getByText("خروجی CSV")).toBeTruthy();
    expect(screen.getByText("چاپ گزارش")).toBeTruthy();
    expect(screen.getByText("پنهان‌سازی کارشناسان بدون عملکرد")).toBeTruthy();

    await waitFor(() => {
      expect(screen.getAllByText("امیرحسین رضایی").length).toBeGreaterThan(0);
      expect(screen.getByText("روند درآمد فروش محقق‌شده ماهانه")).toBeTruthy();
      expect(screen.getByLabelText("نمودار روند فروش ماهانه")).toBeTruthy();
      expect(screen.getByText("شهریور")).toBeTruthy();
      expect(screen.getByText("مهر")).toBeTruthy();
      expect(screen.getByText("آبان")).toBeTruthy();
    });
  });

  it("triggers CSV export download", async () => {
    mockApiFetch.mockImplementation((url: string) => {
      if (url.includes("/reporting/kpi")) return Promise.resolve(mockKpiData);
      if (url.includes("/reporting/agent-performance")) return Promise.resolve(mockLeaderboard);
      return Promise.resolve({});
    });

    renderWithClient(<ReportingPage />);

    const exportBtn = screen.getByText("خروجی CSV");
    fireEvent.click(exportBtn);

    await waitFor(() => {
      expect(mockDownloadBlob).toHaveBeenCalledWith(
        expect.stringContaining("/reporting/export"),
        "peyvand_performance_report.csv"
      );
    });
  });

  it("renders AccessRestrictedView when unauthorized agent visits", () => {
    mockUser = { id: "agent-1", role: "sales_agent", fullName: "کارشناس" };

    renderWithClient(<ReportingPage />);

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("دسترسی محدود شده است")).toBeTruthy();
  });

  it("renders live stream badge + toggle switch and pauses/resumes stream (FR-048)", async () => {
    class MockEventSource {
      onopen: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onmessage: ((ev: MessageEvent) => void) | null = null;
      constructor() {
        setTimeout(() => this.onopen?.(), 0);
      }
      addEventListener() {}
      close() {}
    }
    vi.stubGlobal("EventSource", MockEventSource as any);

    mockApiFetch.mockImplementation((url: string) => {
      if (url.includes("/reporting/kpi")) return Promise.resolve(mockKpiData);
      if (url.includes("/reporting/agent-performance")) return Promise.resolve(mockLeaderboard);
      return Promise.resolve({});
    });

    renderWithClient(<ReportingPage />);

    const streamSwitch = screen.getByRole("switch", { name: "کنترل استریم زنده گزارش" });
    expect(streamSwitch).toBeTruthy();
    expect(await screen.findByText("به‌روزرسانی زنده فعال")).toBeTruthy();

    fireEvent.click(streamSwitch);
    expect(await screen.findByText("به‌روزرسانی زنده متوقف")).toBeTruthy();
    vi.unstubAllGlobals();
  });

  it("renders uniform Print buttons on visible ChartCards (FR-024)", () => {
    mockApiFetch.mockResolvedValue({});
    renderWithClient(<ReportingPage />);

    const printButtons = screen.getAllByRole("button", { name: "چاپ نمودار" });
    expect(printButtons.length).toBeGreaterThanOrEqual(3);
  });
});
