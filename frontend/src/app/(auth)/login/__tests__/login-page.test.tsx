import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import LoginPage from "../page";

const mockApiFetch = vi.fn();
vi.mock("@/lib/api", () => ({
  apiFetch: (...args: any[]) => mockApiFetch(...args),
}));

const mockLogin = vi.fn();
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    login: mockLogin,
    user: null,
  }),
}));

describe("LoginPage US6 Remediation (T080)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders phone form with noValidate, Persian placeholder, inputMode and pattern", () => {
    const { container } = render(<LoginPage />);

    const form = container.querySelector("form");
    expect(form?.getAttribute("novalidate")).not.toBeNull();

    const phoneInput = screen.getByPlaceholderText("۰۹۱۲۳۴۵۶۷۸۹");
    expect(phoneInput).toBeTruthy();
    expect(phoneInput.getAttribute("inputmode")).toBe("numeric");
    expect(phoneInput.getAttribute("pattern")).toBe("[0-9]*");
    expect(phoneInput.getAttribute("type")).toBe("tel");
  });

  it("shows Persian validation error with role=alert on empty phone submit", async () => {
    render(<LoginPage />);

    const submitBtn = screen.getByRole("button", { name: "دریافت کد تایید یکبار مصرف" });
    fireEvent.click(submitBtn);

    const alertEl = await screen.findByRole("alert");
    expect(alertEl.textContent).toContain("لطفاً شماره تلفن همراه خود را وارد نمایید.");
    expect(alertEl.getAttribute("aria-live")).toBe("assertive");
  });

  it("shows Persian validation error on invalid phone format", async () => {
    render(<LoginPage />);

    const phoneInput = screen.getByPlaceholderText("۰۹۱۲۳۴۵۶۷۸۹");
    fireEvent.change(phoneInput, { target: { value: "02112345678" } });

    const submitBtn = screen.getByRole("button", { name: "دریافت کد تایید یکبار مصرف" });
    fireEvent.click(submitBtn);

    const alertEl = await screen.findByRole("alert");
    expect(alertEl.textContent).toContain("شماره همراه باید ۱۱ رقم بوده و با ۰۹ شروع شود");
  });

  it("advances to OTP step and renders OTP input with Persian placeholder, numeric mode and autoComplete=one-time-code", async () => {
    mockApiFetch.mockResolvedValueOnce({ success: true });

    render(<LoginPage />);

    const phoneInput = screen.getByPlaceholderText("۰۹۱۲۳۴۵۶۷۸۹");
    fireEvent.change(phoneInput, { target: { value: "09123456789" } });

    const submitBtn = screen.getByRole("button", { name: "دریافت کد تایید یکبار مصرف" });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith("/auth/otp/request", expect.objectContaining({
        method: "POST",
      }));
    });

    // In OTP step:
    const otpInput = await screen.findByPlaceholderText("۱۲۳۴۵");
    expect(otpInput).toBeTruthy();
    expect(otpInput.getAttribute("inputmode")).toBe("numeric");
    expect(otpInput.getAttribute("pattern")).toBe("[0-9]*");
    expect(otpInput.getAttribute("autocomplete")).toBe("one-time-code");

    // Empty OTP submit validation
    const verifyBtn = screen.getByRole("button", { name: "تایید و ورود به سامانه" });
    fireEvent.click(verifyBtn);

    const alertEl = await screen.findByRole("alert");
    expect(alertEl.textContent).toContain("لطفاً کد تایید ۵ رقمی را وارد فرمایید.");
    expect(alertEl.getAttribute("aria-live")).toBe("assertive");
  });
});
