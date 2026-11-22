import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ActivityDialog } from "../activity-dialog";

const mockApiFetch = vi.fn();
vi.mock("@/lib/api", () => ({
  apiFetch: (...args: any[]) => mockApiFetch(...args),
  getApiErrorMessage: vi.fn((err, fallback) => err?.detail || fallback),
}));

vi.mock("@/lib/use-toast", () => ({
  useToast: () => ({
    toast: vi.fn(),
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

describe("ActivityDialog (T064, T065)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders in create mode and submits new activity with time", async () => {
    mockApiFetch.mockResolvedValueOnce({ id: "act-new", title: "تماس پیگیری" });

    const handleSuccess = vi.fn();
    const handleOpenChange = vi.fn();

    renderWithClient(
      <ActivityDialog
        activity={null}
        open={true}
        onOpenChange={handleOpenChange}
        onSuccess={handleSuccess}
      />
    );

    expect(screen.getByText("ثبت وظیفه یا فعالیت جدید")).toBeTruthy();

    const titleInput = screen.getByPlaceholderText("مثال: جلسه دمو با مشتری");
    fireEvent.change(titleInput, { target: { value: "تماس پیگیری قرارداد" } });

    const submitBtn = screen.getByText("ثبت فعالیت");
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        "/activities",
        expect.objectContaining({
          method: "POST",
        })
      );
      expect(handleSuccess).toHaveBeenCalled();
      expect(handleOpenChange).toHaveBeenCalledWith(false);
    });
  });

  it("renders in edit mode with activity data and allows delete", async () => {
    const existingActivity = {
      id: "act-1",
      title: "جلسه دمو",
      type: "meeting",
      due_date: "2026-11-25T14:30:00Z",
      note: "یادداشت فنی",
      is_done: false,
    };

    renderWithClient(
      <ActivityDialog
        activity={existingActivity}
        open={true}
        onOpenChange={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    expect(screen.getByText("ویرایش فعالیت تقویم")).toBeTruthy();
    expect(screen.getByDisplayValue("جلسه دمو")).toBeTruthy();
    expect(screen.getByDisplayValue("یادداشت فنی")).toBeTruthy();
    expect(screen.getByText("حذف فعالیت")).toBeTruthy();
  });
});
