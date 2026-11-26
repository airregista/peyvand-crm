import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import DashboardPage from "../page";

const mockApiFetch = vi.fn();
vi.mock("@/lib/api", () => ({
  apiFetch: (...args: any[]) => mockApiFetch(...args),
  getApiErrorMessage: vi.fn((err, fallback) => err?.detail || fallback),
}));

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    user: { id: "mgr-1", role: "sales_manager", full_name: "مدیر فروش" },
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
}

describe("DashboardPage (FR-007)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiFetch.mockImplementation((url: string) => {
      if (url.startsWith("/leads?status=new")) {
        return Promise.resolve({ items: [], total: 17 });
      }
      if (url.startsWith("/leads?")) {
        return Promise.resolve({
          items: [
            {
              id: "lead-1",
              full_name: "دمو-سرنخ جدید",
              company_name: "شرکت نمونه",
              source: "وب‌سایت",
              status: "contacted",
            },
          ],
          total: 31,
        });
      }
      if (url.startsWith("/deals/board")) {
        return Promise.resolve({ columns: [], total_open_value: 0, total_open_count: 0 });
      }
      if (url.startsWith("/activities")) {
        return Promise.resolve({ items: [], total: 0 });
      }
      if (url === "/reporting/funnel") {
        return Promise.resolve({ stages: [] });
      }
      if (url === "/reporting/pipeline-health") {
        return Promise.resolve({ total_open_deals: 0, total_rotten_deals: 0, total_rotten_value: 0 });
      }
      if (url === "/reporting/team-performance") {
        return Promise.resolve([]);
      }
      return Promise.resolve({});
    });
  });

  it("counts only status=new leads on the سرنخ‌های جدید card instead of all leads (FR-007)", async () => {
    renderWithClient(<DashboardPage />);

    await waitFor(() => {
      expect(screen.getByText("۱۷")).toBeTruthy();
    });
    expect(screen.queryByText("۳۱")).toBeNull();
    expect(mockApiFetch).toHaveBeenCalledWith("/leads?status=new&page=1&page_size=1");
  });
});
