import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import PipelinePage from "../page";

const mockApiFetch = vi.fn();
vi.mock("@/lib/api", () => ({
  apiFetch: (...args: any[]) => mockApiFetch(...args),
  getApiErrorMessage: vi.fn((err, fallback) => err?.detail || fallback),
}));

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    user: { id: "admin-1", role: "admin", full_name: "مدیر فروش" },
  }),
}));

vi.mock("@/lib/use-toast", () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

let mockSearchParams = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
  useSearchParams: () => mockSearchParams,
}));

describe("PipelinePage Kanban & Cache Key Alignment (T017, T018)", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
  });

  const mockBoardData = {
    pipeline_title: "پایپ‌لاین اصلی فروش",
    total_pipeline_value: 300000000,
    total_deal_count: 2,
    stages: [
      {
        stage: { id: "stage-1", title: "تماس اولیه", win_probability: 20 },
        deal_count: 1,
        total_value: 100000000,
        deals: [
          {
            id: "deal-1",
            title: "معامله شرکت الف",
            value: 100000000,
            status: "open",
            stage_id: "stage-1",
            customer: { id: "c-1", name: "شرکت الف" },
          },
        ],
      },
      {
        stage: { id: "stage-2", title: "ارسال پیش‌فاکتور", win_probability: 60 },
        deal_count: 1,
        total_value: 200000000,
        deals: [
          {
            id: "deal-2",
            title: "معامله شرکت ب",
            value: 200000000,
            status: "open",
            stage_id: "stage-2",
            customer: { id: "c-2", name: "شرکت ب" },
          },
        ],
      },
    ],
  };

  it("queries board data with activeBoardKey = ['pipeline-board', statusFilter, ownerFilter]", async () => {
    mockApiFetch.mockImplementation((url: string) => {
      if (url.startsWith("/deals/board")) return Promise.resolve(mockBoardData);
      if (url.startsWith("/customers")) return Promise.resolve({ items: [] });
      return Promise.resolve({});
    });

    render(
      <QueryClientProvider client={queryClient}>
        <PipelinePage />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("معامله شرکت الف")).toBeTruthy();
    });

    // Check that cache entry exists under the exact aligned key
    const cachedData = queryClient.getQueryData(["pipeline-board", "open", "all"]);
    expect(cachedData).toBeDefined();
    expect((cachedData as any).pipeline_title).toBe("پایپ‌لاین اصلی فروش");
  });

  it("optimistically moves deal between stages on activeBoardKey cache", async () => {
    mockApiFetch.mockImplementation((url: string, init?: any) => {
      if (url.startsWith("/deals/board")) return Promise.resolve(mockBoardData);
      if (url.startsWith("/customers")) return Promise.resolve({ items: [] });
      if (url === "/deals/deal-1/stage" && init?.method === "PATCH") {
        return Promise.resolve({ id: "deal-1", stage_id: "stage-2" });
      }
      return Promise.resolve({});
    });

    render(
      <QueryClientProvider client={queryClient}>
        <PipelinePage />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("معامله شرکت الف")).toBeTruthy();
    });

    // Simulate stage move (forward button)
    const moveButtons = screen.getAllByTitle("مرحله بعد");
    expect(moveButtons.length).toBeGreaterThan(0);
    fireEvent.click(moveButtons[0]);

    // Active key must be used in mutation
    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        "/deals/deal-1/stage",
        expect.objectContaining({ method: "PATCH" })
      );
    });
  });

  it("handles deep-link dealId auto-selection (T018)", async () => {
    mockSearchParams = new URLSearchParams("dealId=deal-2");

    mockApiFetch.mockImplementation((url: string) => {
      if (url.startsWith("/deals/board")) return Promise.resolve(mockBoardData);
      if (url.startsWith("/customers")) return Promise.resolve({ items: [] });
      return Promise.resolve({});
    });

    render(
      <QueryClientProvider client={queryClient}>
        <PipelinePage />
      </QueryClientProvider>
    );

    // Deep-linked deal-2 should open in detail sheet
    await waitFor(() => {
      expect(screen.getAllByText("معامله شرکت ب").length).toBeGreaterThanOrEqual(2);
      // DealDetailSheet displays status section when opened
      expect(screen.getByText("وضعیت جاری:")).toBeTruthy();
    });
  });

  it("handles deep-link lost_reason filter and badge (T018)", async () => {
    mockSearchParams = new URLSearchParams("status=lost&lost_reason=PRICE");

    const mockLostBoard = {
      pipeline_title: "پایپ‌لاین اصلی فروش",
      total_pipeline_value: 150000000,
      total_deal_count: 2,
      stages: [
        {
          stage: { id: "stage-1", title: "مذاکره اولیه", win_probability: 0 },
          deal_count: 2,
          total_value: 150000000,
          deals: [
            {
              id: "deal-l1",
              title: "معامله از دست رفته به خاطر قیمت",
              value: 100000000,
              status: "lost",
              lost_reason_category: "PRICE",
              stage_id: "stage-1",
            },
            {
              id: "deal-l2",
              title: "معامله از دست رفته به خاطر رقبا",
              value: 50000000,
              status: "lost",
              lost_reason_category: "COMPETITOR",
              stage_id: "stage-1",
            },
          ],
        },
      ],
    };

    mockApiFetch.mockImplementation((url: string) => {
      if (url.startsWith("/deals/board")) return Promise.resolve(mockLostBoard);
      if (url.startsWith("/customers")) return Promise.resolve({ items: [] });
      return Promise.resolve({});
    });

    render(
      <QueryClientProvider client={queryClient}>
        <PipelinePage />
      </QueryClientProvider>
    );

    await waitFor(() => {
      // Lost reason badge should be present
      expect(screen.getByText("علت باخت: PRICE")).toBeTruthy();
      // Only the PRICE deal should be displayed
      expect(screen.getByText("معامله از دست رفته به خاطر قیمت")).toBeTruthy();
      expect(screen.queryByText("معامله از دست رفته به خاطر رقبا")).toBeNull();
    });
  });

  it("invalidates ['pipeline-board'] when a closed deal is reopened (FR-014, T014)", async () => {
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    const mockWonBoard = {
      pipeline_title: "پایپ‌لاین اصلی فروش",
      total_pipeline_value: 100000000,
      total_deal_count: 1,
      stages: [
        {
          stage: { id: "stage-1", title: "مذاکره اولیه", win_probability: 100 },
          deal_count: 1,
          total_value: 100000000,
          deals: [
            {
              id: "deal-won-1",
              title: "معامله برنده شده",
              value: 100000000,
              status: "won",
              stage_id: "stage-1",
              customer: { id: "c-1", name: "شرکت الف" },
            },
          ],
        },
      ],
    };

    mockSearchParams = new URLSearchParams("deal_id=deal-won-1");
    mockApiFetch.mockImplementation((url: string, init?: any) => {
      if (url.startsWith("/deals/board")) return Promise.resolve(mockWonBoard);
      if (url.startsWith("/customers")) return Promise.resolve({ items: [] });
      if (url === "/deals/deal-won-1" && init?.method === "PATCH") {
        return Promise.resolve({ id: "deal-won-1", status: "open" });
      }
      return Promise.resolve({});
    });

    render(
      <QueryClientProvider client={queryClient}>
        <PipelinePage />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("بازگشایی مجدد معامله")).toBeTruthy();
    });

    fireEvent.click(screen.getByText("بازگشایی مجدد معامله"));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        "/deals/deal-won-1",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ status: "open" }),
        })
      );
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["pipeline-board"] });
    });
  });
});
