import { describe, it, expect, vi } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import React from "react";
import { PhoneField } from "@/components/shared/phone-field";
import { EmailField } from "@/components/shared/email-field";
import { MoneyField } from "@/components/shared/money-field";
import { CsvImportDialog } from "@/components/shared/csv-import-dialog";

// Mock apiFetch and toast
vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  downloadBlob: vi.fn(),
}));

vi.mock("@/lib/use-toast", () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

describe("US6: Accessibility & Input Alerts", () => {
  it("renders inline field errors with role=alert and aria-live=assertive", () => {
    const { rerender } = render(
      <PhoneField
        value="0912"
        onChange={vi.fn()}
        error="شماره باید ۱۱ رقم باشد"
      />
    );

    const phoneAlert = screen.getByRole("alert");
    expect(phoneAlert.textContent).toBe("شماره باید ۱۱ رقم باشد");
    expect(phoneAlert.getAttribute("aria-live")).toBe("assertive");

    rerender(
      <EmailField
        value="invalid"
        onChange={vi.fn()}
        error="ایمیل نامعتبر است"
      />
    );

    const emailAlert = screen.getByRole("alert");
    expect(emailAlert.textContent).toBe("ایمیل نامعتبر است");
    expect(emailAlert.getAttribute("aria-live")).toBe("assertive");

    rerender(
      <MoneyField
        value={100}
        onChange={vi.fn()}
        error="مبلغ نامعتبر است"
      />
    );

    const moneyAlert = screen.getByRole("alert");
    expect(moneyAlert.textContent).toBe("مبلغ نامعتبر است");
    expect(moneyAlert.getAttribute("aria-live")).toBe("assertive");
  });
});

describe("US6: Localized CSV Upload & Principle II Compliance (T083)", () => {
  it("renders Persian upload button text and encapsulated input", () => {
    render(
      <CsvImportDialog
        open={true}
        onOpenChange={vi.fn()}
        title="ورود گروهی سرنخ‌ها"
        importEndpoint="/leads/import"
        templateEndpoint="/leads/template"
        templateFilename="leads.csv"
        onSuccess={vi.fn()}
      />
    );

    // Persian localized upload button
    expect(screen.getByText("انتخاب فایل")).toBeTruthy();
    expect(screen.getByText("دانلود نمونه CSV")).toBeTruthy();
    expect(screen.getByText("هیچ فایلی انتخاب نشده است (.csv)")).toBeTruthy();

    // Hidden input with accessible label
    const fileInput = screen.getByLabelText("انتخاب فایل CSV");
    expect(fileInput).toBeTruthy();
    expect(fileInput.getAttribute("type")).toBe("file");
    expect(fileInput.getAttribute("accept")).toBe(".csv");
  });
});
