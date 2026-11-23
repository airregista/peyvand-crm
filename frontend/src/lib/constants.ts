/**
 * Centralized Application Constants
 * Reference: specs/011-frontend-ux-consistency-and-rtl/contracts/constants-and-labels-contract.md
 * and specs/017-frontend-codebase-cleanup/contracts/constants-and-tokens-contract.md
 */

export const API_BASE_URL: string =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export const USD_TO_IRR_RATE = 65000;
export const EUR_TO_IRR_RATE = 70000;
export const OTP_RESEND_DELAY_SECONDS = 120;
export const OTP_CODE_LENGTH = 5;
export const DEFAULT_PAGE_SIZE = 12;
export const PIPELINE_CUSTOMERS_PAGE_SIZE = 50;
export const CAMPAIGN_LOGS_PAGE_SIZE = 50;
export const DASHBOARD_LEADS_PAGE_SIZE = 5;
