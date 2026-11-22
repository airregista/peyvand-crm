import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CampaignLogSheet } from "../campaign-log-sheet";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
}));

describe("CampaignLogSheet Component (T041)", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  const mockCampaign = {
    id: "camp-123",
    title: "کمپین ویژه بلک‌فرایدی",
    total_recipients: 100,
    sent_count: 85,
    failed_count: 15,
  };

  it("renders campaign delivery log sheet with recipient table", async () => {
    const { apiFetch } = await import("@/lib/api");
    (apiFetch as any).mockResolvedValueOnce({
      items: [
        {
          id: "log-1",
          recipient: "09121112233",
          status: "sent",
          error_message: null,
          sent_at: "2026-11-22T10:00:00Z",
        },
        {
          id: "log-2",
          recipient: "09124445566",
          status: "failed",
          error_message: "شماره در بلک‌لیست مخابراتی است",
          sent_at: "2026-11-22T10:01:00Z",
        },
      ],
      total: 2,
      page: 1,
      page_size: 50,
    });

    render(
      <QueryClientProvider client={queryClient}>
        <CampaignLogSheet
          campaign={mockCampaign}
          open={true}
          onOpenChange={vi.fn()}
        />
      </QueryClientProvider>
    );

    expect(screen.getByText(/گزارش جزئیات ارسال/)).toBeTruthy();
    expect(screen.getByText(/کمپین ویژه بلک‌فرایدی/)).toBeTruthy();

    // Wait for table to load
    await waitFor(() => {
      expect(screen.getByText("گیرنده")).toBeTruthy();
      expect(screen.getByText("وضعیت")).toBeTruthy();
      expect(screen.getByText("جزئیات و علت خطا")).toBeTruthy();
      expect(screen.getByText("شماره در بلک‌لیست مخابراتی است")).toBeTruthy();
    });
  });
});

