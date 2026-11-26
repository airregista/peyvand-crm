import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CalendarPage from "../page";

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    user: { id: "user-1", full_name: "کارشناس تست", role: "sales_agent" },
    loading: false,
  }),
}));

vi.mock("@/lib/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  getApiErrorMessage: (err: any, fallback = "خطا") => err?.detail || err?.message || fallback,
}));

vi.mock("@/components/calendar/activity-dialog", () => ({
  ActivityDialog: ({ open }: { open: boolean }) =>
    open ? <div data-testid="activity-dialog-mock">dialog</div> : null,
}));

describe("CalendarPage (FR-019, FR-020, FR-051)", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  const renderCalendar = () =>
    render(
      <QueryClientProvider client={queryClient}>
        <CalendarPage />
      </QueryClientProvider>
    );

  it("renders Shamsi prev/next month navigation and امروز button, and updates viewed month", async () => {
    const { apiFetch } = await import("@/lib/api");
    (apiFetch as any).mockResolvedValue({
      items: [
        {
          id: "act-1",
          title: "تماس پیگیری",
          type: "call",
          due_date: new Date().toISOString(),
          is_done: false,
        },
      ],
    });

    renderCalendar();

    const currentLabel = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      month: "long",
      year: "numeric",
    }).format(new Date());

    await waitFor(() => {
      expect(screen.getByText(currentLabel)).toBeTruthy();
    });

    const nextBtn = screen.getByRole("button", { name: "ماه بعد" });
    const prevBtn = screen.getByRole("button", { name: "ماه قبل" });
    const todayBtn = screen.getByRole("button", { name: "امروز" });

    fireEvent.click(nextBtn);
    expect(screen.queryByText(currentLabel)).toBeNull();

    fireEvent.click(todayBtn);
    expect(screen.getByText(currentLabel)).toBeTruthy();

    fireEvent.click(prevBtn);
    expect(screen.queryByText(currentLabel)).toBeNull();
  });

  it("displays explicit SelectValue labels on activity type and status filters", async () => {
    const { apiFetch } = await import("@/lib/api");
    (apiFetch as any).mockResolvedValue({ items: [] });

    renderCalendar();

    await waitFor(() => {
      const typeTrigger = screen.getByRole("combobox", { name: "فیلتر نوع فعالیت" });
      const statusTrigger = screen.getByRole("combobox", { name: "فیلتر وضعیت انجام" });
      expect(typeTrigger.textContent).toContain("تمام انواع فعالیت‌ها");
      expect(statusTrigger.textContent).toContain("تمام وضعیت‌ها");
    });
  });

  it("toggles activity done directly from monthly grid card checkmark button", async () => {
    const { apiFetch } = await import("@/lib/api");
    const todayIso = new Date().toISOString();
    (apiFetch as any).mockImplementation(async (url: string, opts?: any) => {
      if (url.startsWith("/activities/") && opts?.method === "PATCH") {
        return { id: "act-99", is_done: true };
      }
      return {
        items: [
          {
            id: "act-99",
            title: "جلسه دمو محصول",
            type: "meeting",
            due_date: todayIso,
            is_done: false,
          },
        ],
      };
    });

    renderCalendar();

    const quickDoneBtn = await screen.findByRole("button", {
      name: "انجام شد: جلسه دمو محصول",
    });
    fireEvent.click(quickDoneBtn);

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith("/activities/act-99", {
        method: "PATCH",
        body: JSON.stringify({ is_done: true }),
      });
    });

    // Clicking the checkmark should NOT open the edit dialog
    expect(screen.queryByTestId("activity-dialog-mock")).toBeNull();
  });
});
