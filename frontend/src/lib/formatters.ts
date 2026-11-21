// Persian Localization & Formatting Utilities matching template/peyvand_crm.tsx
import { USD_TO_IRR_RATE, EUR_TO_IRR_RATE } from "@/lib/constants";

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
const ARABIC_DIGIT_MAP: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};
const PERSIAN_DIGIT_MAP: Record<string, string> = {
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
  "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
};

export function toPersianDigits(input: number | string | null | undefined): string {
  if (input === null || input === undefined) return "";
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

/**
 * Normalizes Persian and Arabic numerals to ASCII digits.
 * Strips non-digit characters except minus sign and decimal point.
 */
export function parsePersianDigits(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return "";
  const converted = String(input)
    .replace(/[۰-۹]/g, (d) => PERSIAN_DIGIT_MAP[d] ?? d)
    .replace(/[٠-٩]/g, (d) => ARABIC_DIGIT_MAP[d] ?? d);
  return converted.replace(/[^0-9.]/g, "");
}

export function formatMoney(amountToman: number | string | null | undefined, currency: "IRT" | "USD" | "EUR" = "IRT"): string {
  const num = typeof amountToman === "string" ? parseFloat(amountToman) || 0 : Number(amountToman) || 0;
  if (currency === "USD") {
    const usd = Math.round(num / USD_TO_IRR_RATE);
    return `${toPersianDigits(usd.toLocaleString("en-US"))} دلار`;
  }
  if (currency === "EUR") {
    const eur = Math.round(num / EUR_TO_IRR_RATE);
    return `${toPersianDigits(eur.toLocaleString("en-US"))} یورو`;
  }
  return `${toPersianDigits(num.toLocaleString("en-US"))} تومان`;
}

/** Jalali helpers — Intl with the persian calendar (proven in calendar/page.tsx:50). */
export function jalaliDayInfo(d: Date): { day: number; month: number; year: number } {
  const fmt = new Intl.DateTimeFormat("en-u-ca-persian", { day: "numeric", month: "numeric", year: "numeric" });
  const raw = fmt.formatToParts(d);
  const get = (t: string) => raw.find((p) => p.type === t)?.value ?? "";
  return {
    day: Number(get("day")),
    month: Number(get("month")),
    year: Number(get("year").replace(/[^0-9]/g, "")),
  };
}

const jalaliDayFmt = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric" });
export function jalaliDayLabel(d: Date): string {
  return jalaliDayFmt.format(d);
}

/** Absolute date key (YYYY-MM-DD) in local time — the calendar groups by it. */
export function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
