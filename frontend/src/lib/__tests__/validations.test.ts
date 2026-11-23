import { describe, expect, it } from "vitest";
import { validateIranianPhone, normalizePhone, validateEmail, toAsciiDigits } from "../validations";
import { parsePersianDigits } from "../formatters";

describe("Validations & Numeral Normalization", () => {
  it("normalizes Persian and Arabic-Indic numerals to ASCII digits", () => {
    expect(toAsciiDigits("۰۹۱۲۳۴۵۶۷۸۹ - ٠١٢٣٤٥٦٧٨٩")).toBe("09123456789 - 0123456789");
  });

  it("normalizes Persian digits to ASCII", () => {
    expect(parsePersianDigits("۱۲۳۴۵۶")).toBe("123456");
    expect(parsePersianDigits("۰۹۱۲-۳۴۵-۶۷۸۹")).toBe("09123456789");
    expect(parsePersianDigits("185,000,000 تومان")).toBe("185000000");
  });

  it("normalizes phone numbers from different formats and prefixes", () => {
    expect(normalizePhone("+98 912 345 6789")).toBe("09123456789");
    expect(normalizePhone("00989123456789")).toBe("09123456789");
    expect(normalizePhone("9123456789")).toBe("09123456789");
    expect(normalizePhone("۰۹۱۲۳۴۵۶۷۸۹")).toBe("09123456789");
    expect(normalizePhone("021-8888-8888")).toBe("02188888888");
  });

  it("validates mobile and landline Iranian phone numbers", () => {
    const mobile = validateIranianPhone("09123456789");
    expect(mobile.isValid).toBe(true);
    expect(mobile.type).toBe("mobile");

    const landline = validateIranianPhone("02188888888");
    expect(landline.isValid).toBe(true);
    expect(landline.type).toBe("landline");

    const invalid = validateIranianPhone("0912345");
    expect(invalid.isValid).toBe(false);
    expect(invalid.type).toBe("invalid");
    expect(invalid.error).toBeDefined();
  });

  it("validates RFC email addresses", () => {
    expect(validateEmail("user@example.com").isValid).toBe(true);
    expect(validateEmail("invalid-email").isValid).toBe(false);
    expect(validateEmail("").isValid).toBe(true); // Optional field
  });
});
