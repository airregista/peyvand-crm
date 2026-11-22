import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { DealDetailSheet } from "../deal-sheet";

// Mock apiFetch and auth
vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  getApiErrorMessage: vi.fn((err, fallback) => err?.detail || fallback),
}));

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    user: { id: "user-1", full_name: "مدیر تستی", role: "admin" },
  }),
}));

vi.mock("@/lib/use-toast", () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

describe("DealDetailSheet Component (US1)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockDeal = {
    id: "deal-123",
    title: "قرارداد تأمین تجهیزات",
    value: 120000000,
    currency: "TOMAN",
    status: "open",
    stage_id: "stage-1",
    customer: { id: "cust-1", name: "شرکت نمونه" },
  };

  const mockStages = [
    { id: "stage-1", title: "مذاکره اولیه", win_probability: 20 },
    { id: "stage-2", title: "پیشنهاد مالی", win_probability: 60 },
  ];

  it("opens confirmation AlertDialog before marking deal as Won", async () => {
    const handleUpdated = vi.fn();
    const handleClose = vi.fn();

    render(
      <DealDetailSheet
        deal={mockDeal}
        stages={mockStages}
        onClose={handleClose}
        onUpdated={handleUpdated}
        onTriggerLostModal={vi.fn()}
      />
    );

    // Click Won button
    const wonBtn = screen.getByText("موفق (Won)");
    fireEvent.click(wonBtn);

    // Verify confirmation alert dialog appears
    expect(screen.getByText("تایید معامله موفق (Won)")).toBeTruthy();
    expect(
      screen.getByText(/آیا از ثبت معامله «قرارداد تأمین تجهیزات» به عنوان معامله موفق/)
    ).toBeTruthy();

    const { apiFetch } = await import("@/lib/api");
    (apiFetch as any).mockResolvedValueOnce({ ok: true });

    // Click confirm in AlertDialog
    const confirmBtn = screen.getByText("تایید و ثبت برد");
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        "/deals/deal-123",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ status: "won" }),
        })
      );
      expect(handleUpdated).toHaveBeenCalled();
      expect(handleClose).toHaveBeenCalled();
    });
  });

  it("opens confirmation AlertDialog before deleting a deal", async () => {
    const handleUpdated = vi.fn();
    const handleClose = vi.fn();

    render(
      <DealDetailSheet
        deal={mockDeal}
        stages={mockStages}
        onClose={handleClose}
        onUpdated={handleUpdated}
        onTriggerLostModal={vi.fn()}
      />
    );

    // Click delete deal button
    const deleteBtn = screen.getByText("حذف معامله");
    fireEvent.click(deleteBtn);

    // Verify delete confirmation alert dialog appears
    expect(
      screen.getByText(/آیا از حذف معامله «قرارداد تأمین تجهیزات» و انتقال آن به سطل بازیافت اطمینان دارید؟/)
    ).toBeTruthy();

    const { apiFetch } = await import("@/lib/api");
    (apiFetch as any).mockResolvedValueOnce({ ok: true });

    // Click confirm deletion
    const confirmActionButtons = screen.getAllByText("حذف معامله");
    // Second one is the AlertDialogAction button
    const confirmAction = confirmActionButtons[confirmActionButtons.length - 1];
    fireEvent.click(confirmAction);

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        "/deals/deal-123",
        expect.objectContaining({
          method: "DELETE",
        })
      );
      expect(handleUpdated).toHaveBeenCalled();
      expect(handleClose).toHaveBeenCalled();
    });
  });
});
