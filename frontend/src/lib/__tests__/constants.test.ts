import { describe, it, expect } from "vitest";
import {
  USD_TO_IRR_RATE,
  EUR_TO_IRR_RATE,
  OTP_RESEND_DELAY_SECONDS,
  OTP_CODE_LENGTH,
  DEFAULT_PAGE_SIZE,
  PIPELINE_CUSTOMERS_PAGE_SIZE,
  DASHBOARD_LEADS_PAGE_SIZE,
} from "../constants";

describe("Application Constants", () => {
  it("defines standard currency conversion rates", () => {
    expect(USD_TO_IRR_RATE).toBe(65000);
    expect(EUR_TO_IRR_RATE).toBe(70000);
  });

  it("defines OTP configuration values", () => {
    expect(OTP_RESEND_DELAY_SECONDS).toBe(120);
    expect(OTP_CODE_LENGTH).toBe(5);
  });

  it("defines pagination page size limits", () => {
    expect(DEFAULT_PAGE_SIZE).toBe(12);
    expect(PIPELINE_CUSTOMERS_PAGE_SIZE).toBe(50);
    expect(DASHBOARD_LEADS_PAGE_SIZE).toBe(5);
  });
});
