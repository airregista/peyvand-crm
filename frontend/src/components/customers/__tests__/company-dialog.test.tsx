import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { CompanyDialog } from "../company-dialog";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  getApiErrorMessage: vi.fn((err, fallback) => err?.detail || fallback),
}));

vi.mock("@/lib/use-toast", () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

describe("CompanyDialog Component (T033/T034/T036)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders create company dialog with Persian labels and validates empty submit", async () => {
    const handleSuccess = vi.fn();
    const handleOpenChange = vi.fn();

    render(
      <CompanyDialog
        open={true}
        onOpenChange={handleOpenChange}
        onSuccess={handleSuccess}
      />
    );

    expect(screen.getByText("ثبت شرکت و سازمان جدید")).toBeTruthy();
    expect(screen.getByText(/نام شرکت یا سازمان/)).toBeTruthy();

    // Submit empty form
    const submitBtn = screen.getByText("ثبت شرکت");
    fireEvent.click(submitBtn);

    // Inline Persian error validation check
    expect(
      screen.getByText("لطفاً نام شرکت یا سازمان را وارد نمایید.")
    ).toBeTruthy();

    const { apiFetch } = await import("@/lib/api");
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("submits POST on valid company creation", async () => {
    const handleSuccess = vi.fn();
    const handleOpenChange = vi.fn();

    render(
      <CompanyDialog
        open={true}
        onOpenChange={handleOpenChange}
        onSuccess={handleSuccess}
      />
    );

    const nameInput = screen.getByPlaceholderText("مثال: داده‌پردازان فناور");
    fireEvent.change(nameInput, { target: { value: "شرکت پردیس فناور" } });

    const phoneInput = screen.getByPlaceholderText("۰۲۱۸۸۹۹۰۰۱۱");
    fireEvent.change(phoneInput, { target: { value: "02188776655" } });

    const { apiFetch } = await import("@/lib/api");
    (apiFetch as any).mockResolvedValueOnce({ id: "comp-1", name: "شرکت پردیس فناور" });

    const submitBtn = screen.getByText("ثبت شرکت");
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        "/customers/companies",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            name: "شرکت پردیس فناور",
            industry: null,
            phone: "02188776655",
            website: null,
            address: null,
          }),
        })
      );
      expect(handleSuccess).toHaveBeenCalled();
      expect(handleOpenChange).toHaveBeenCalledWith(false);
    });
  });

  it("submits PATCH on company edit mode", async () => {
    const handleSuccess = vi.fn();
    const handleOpenChange = vi.fn();

    const existingCompany = {
      id: "comp-99",
      name: "شرکت داده‌پردازان",
      industry: "فناوری",
      phone: "02188990011",
      website: "https://example.com",
      address: "تهران",
    };

    render(
      <CompanyDialog
        open={true}
        onOpenChange={handleOpenChange}
        company={existingCompany}
        onSuccess={handleSuccess}
      />
    );

    expect(screen.getByText("ویرایش اطلاعات شرکت")).toBeTruthy();
    const submitBtn = screen.getByText("ذخیره تغییرات");

    const nameInput = screen.getByDisplayValue("شرکت داده‌پردازان");
    fireEvent.change(nameInput, { target: { value: "شرکت داده‌پردازان نوین" } });

    const { apiFetch } = await import("@/lib/api");
    (apiFetch as any).mockResolvedValueOnce({ id: "comp-99", name: "شرکت داده‌پردازان نوین" });

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        "/customers/companies/comp-99",
        expect.objectContaining({
          method: "PATCH",
        })
      );
      expect(handleSuccess).toHaveBeenCalled();
    });
  });
});
