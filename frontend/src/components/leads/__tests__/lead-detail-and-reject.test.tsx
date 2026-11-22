import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LeadRejectDialog } from "../lead-reject-dialog";
import { LeadDetailSheet } from "../lead-detail-sheet";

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

describe("LeadRejectDialog & LeadDetailSheet (T060, T061)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockLead = {
    id: "lead-1",
    full_name: "سارا حسینی",
    phone: "09121112233",
    email: "sara@example.com",
    company_name: "توسعه ابری",
    source: "وب‌سایت",
    priority: "high",
    status: "new",
    notes: "یادداشت تستی اولیه",
    assigned_to: { id: "user-1", full_name: "امیرحسین رضایی" },
  };

  it("submits lead rejection with selected reason and optional notes", async () => {
    mockApiFetch.mockResolvedValueOnce({
      id: "lead-1",
      status: "lost",
      lost_reason: "خرید از شرکت‌های رقیب",
    });

    const handleSuccess = vi.fn();
    const handleOpenChange = vi.fn();

    render(
      <LeadRejectDialog
        lead={mockLead}
        open={true}
        onOpenChange={handleOpenChange}
        onSuccess={handleSuccess}
      />
    );

    expect(screen.getByText("رد سرنخ و ثبت علت عدم موفقیت")).toBeTruthy();
    expect(screen.getByText("سارا حسینی")).toBeTruthy();

    const submitBtn = screen.getByText("تایید رد سرنخ");
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        "/leads/lead-1/reject",
        expect.objectContaining({
          method: "POST",
        })
      );
      expect(handleSuccess).toHaveBeenCalled();
      expect(handleOpenChange).toHaveBeenCalledWith(false);
    });
  });

  it("renders LeadDetailSheet with contact details, editable notes and actions", async () => {
    mockApiFetch.mockResolvedValueOnce({ items: [] }); // activities

    const handleConvert = vi.fn();
    const handleReject = vi.fn();
    const handleStatusChange = vi.fn();

    renderWithClient(
      <LeadDetailSheet
        lead={mockLead}
        open={true}
        onOpenChange={vi.fn()}
        onConvert={handleConvert}
        onReject={handleReject}
        onStatusChange={handleStatusChange}
      />
    );

    expect(screen.getByText("سارا حسینی")).toBeTruthy();
    expect(screen.getByText("توسعه ابری", { exact: false })).toBeTruthy();
    expect(screen.getByText("مسئول: امیرحسین رضایی")).toBeTruthy();

    // Notes textarea
    const notesArea = screen.getByDisplayValue("یادداشت تستی اولیه");
    expect(notesArea).toBeTruthy();

    // Trigger actions
    const convertBtn = screen.getByText("تبدیل به مشتری");
    fireEvent.click(convertBtn);
    expect(handleConvert).toHaveBeenCalledWith(mockLead);

    const rejectBtn = screen.getByText("رد سرنخ با دلیل");
    fireEvent.click(rejectBtn);
    expect(handleReject).toHaveBeenCalledWith(mockLead);
  });
});
