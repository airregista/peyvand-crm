/**
 * Validation and normalization utilities for Iranian phone numbers and emails.
 * Reference: specs/006-ui-consistency-and-polish/contracts/validation-api.md
 */

const PERSIAN_ARABIC_DIGIT_MAP: Record<string, string> = {
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
  "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

/**
 * Normalizes input digits to standard ASCII digits.
 */
export function toAsciiDigits(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return "";
  return String(input).replace(/[۰-۹٠-٩]/g, (char) => PERSIAN_ARABIC_DIGIT_MAP[char] ?? char);
}

/**
 * Cleans phone input on typing or pasting:
 * Converts Persian/Arabic digits, strips +98/0098 prefixes, removes non-digits,
 * ensures leading zero if starting with 9, and restricts to max 11 digits.
 */
export function normalizePhone(raw: string): string {
  if (!raw) return "";
  let val = toAsciiDigits(raw).trim();
  // Strip non-digit and non-plus characters
  val = val.replace(/[\s\-_()]/g, "");

  if (val.startsWith("+98")) {
    val = "0" + val.slice(3);
  } else if (val.startsWith("0098")) {
    val = "0" + val.slice(4);
  } else if (val.startsWith("98") && val.length > 10) {
    val = "0" + val.slice(2);
  } else if (val.startsWith("9") && val.length === 10) {
    val = "0" + val;
  }

  // Keep only digits
  val = val.replace(/\D/g, "");

  // Max 11 digits for Iranian numbers
  return val.slice(0, 11);
}

export interface IranianPhoneValidationResult {
  isValid: boolean;
  type: "mobile" | "landline" | "invalid";
  normalized: string;
  error?: string;
}

/**
 * Validates Iranian mobile (09...) or provincial corporate landline (01-08...) phone numbers.
 * Exactly 11 digits required.
 */
export function validateIranianPhone(phone: string): IranianPhoneValidationResult {
  const normalized = normalizePhone(phone);

  if (!normalized) {
    return {
      isValid: false,
      type: "invalid",
      normalized: "",
      error: "شماره تلفن الزامی است",
    };
  }

  // Mobile: starts with 09 followed by 9 digits
  if (/^09\d{9}$/.test(normalized)) {
    return {
      isValid: true,
      type: "mobile",
      normalized,
    };
  }

  // Provincial landline: starts with 01..08 followed by 9 digits
  if (/^0[1-8]\d{9}$/.test(normalized)) {
    return {
      isValid: true,
      type: "landline",
      normalized,
    };
  }

  return {
    isValid: false,
    type: "invalid",
    normalized,
    error: "شماره تلفن باید ۱۱ رقم و با پیش‌شماره معتبر شروع شود",
  };
}

export interface EmailValidationResult {
  isValid: boolean;
  normalized: string;
  error?: string;
}

/**
 * Validates RFC-compliant email address.
 * If empty string provided, returns isValid: true (callers enforce presence if required).
 */
export function validateEmail(email: string): EmailValidationResult {
  const normalized = (email || "").trim().toLowerCase();
  if (!normalized) {
    return { isValid: true, normalized: "" };
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(normalized)) {
    return {
      isValid: false,
      normalized,
      error: "ایمیل وارد شده نامعتبر است",
    };
  }

  return {
    isValid: true,
    normalized,
  };
}
