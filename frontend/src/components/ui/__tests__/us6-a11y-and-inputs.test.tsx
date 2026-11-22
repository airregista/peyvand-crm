import { describe, it, expect, vi } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import React from "react";
import { Alert, AlertTitle, AlertDescription } from "../alert";
import { FormError, FormBanner } from "../form";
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

describe("US6: Accessibility & Alert Primitives (T079)", () => {
  it("renders Alert with role=alert and aria-live=assertive", () => {
    const { getByRole, getByText } = render(
      <Alert variant="destructive">
        <AlertTitle>خطای دسترسی</AlertTitle>
        <AlertDescription>شما مجوز مشاهده این صفحه را ندارید.</AlertDescription>
      </Alert>
    );

    const alertEl = getByRole("alert");
    expect(alertEl).toBeTruthy();
    expect(alertEl.getAttribute("aria-live")).toBe("assertive");
    expect(getByText("خطای دسترسی")).toBeTruthy();
    expect(getByText("شما مجوز مشاهده این صفحه را ندارید.")).toBeTruthy();
  });

  it("renders FormError with role=alert and aria-live=assertive when children provided", () => {
    const { getByRole, getByText } = render(
      <FormError>شماره تماس وارد شده معتبر نمی‌باشد</FormError>
    );

    const errorEl = getByRole("alert");
    expect(errorEl).toBeTruthy();
    expect(errorEl.getAttribute("aria-live")).toBe("assertive");
    expect(getByText("شماره تماس وارد شده معتبر نمی‌باشد")).toBeTruthy();
  });

  it("returns null for FormError when children are falsy", () => {
    const { container } = render(<FormError>{null}</FormError>);
    expect(container.firstChild).toBeNull();
  });

  it("renders FormBanner with role=alert and aria-live=assertive across variants", () => {
    const { getByRole, rerender } = render(
      <FormBanner variant="destructive">خطای بحرانی در ثبت فرم</FormBanner>
    );

    let bannerEl = getByRole("alert");
    expect(bannerEl.getAttribute("aria-live")).toBe("assertive");
    expect(bannerEl.className).toContain("text-destructive");

    rerender(<FormBanner variant="warning">هشدار تکراری بودن شماره</FormBanner>);
    bannerEl = getByRole("alert");
    expect(bannerEl.className).toContain("text-warning");

    rerender(<FormBanner variant="success">عملیات با موفقیت انجام شد</FormBanner>);
    bannerEl = getByRole("alert");
    expect(bannerEl.className).toContain("text-success");
  });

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
