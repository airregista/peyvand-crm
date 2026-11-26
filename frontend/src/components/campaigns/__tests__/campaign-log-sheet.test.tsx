import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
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

  it("renders 50-row prev/next pagination controls and fetches next page (FR-049)", async () => {
    const { apiFetch } = await import("@/lib/api");
    (apiFetch as any)
      .mockResolvedValueOnce({
        items: [
          {
            id: "log-p1",
            recipient: "09120000001",
            status: "sent",
            error_message: null,
            sent_at: "2026-11-22T10:00:00Z",
          },
        ],
        total: 75,
        page: 1,
        page_size: 50,
        total_pages: 2,
      })
      .mockResolvedValueOnce({
        items: [
          {
            id: "log-p2",
            recipient: "09120000051",
            status: "sent",
            error_message: null,
            sent_at: "2026-11-22T10:05:00Z",
          },
        ],
        total: 75,
        page: 2,
        page_size: 50,
        total_pages: 2,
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

    const nextBtn = await screen.findByRole("button", { name: "صفحه بعدی" });
    const prevBtn = screen.getByRole("button", { name: "صفحه قبلی" });
    expect((prevBtn as HTMLButtonElement).disabled).toBe(true);
    expect((nextBtn as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(nextBtn);

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        "/campaigns/camp-123/logs?page=2&page_size=50"
      );
    });
  });
});

