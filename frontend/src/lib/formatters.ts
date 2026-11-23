// Persian Localization & Formatting Utilities matching template/peyvand_crm.tsx
import { USD_TO_IRR_RATE, EUR_TO_IRR_RATE } from "@/lib/constants";

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
const PERSIAN_ARABIC_DIGIT_MAP: Record<string, string> = {
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
  "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

export function toPersianDigits(input: number | string | null | undefined): string {
  if (input === null || input === undefined) return "";
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

/**
 * Authoritative utility to convert Persian and Arabic-Indic numerals to ASCII digits.
 * Single source of truth replacing duplicate local implementations.
 */
export function toAsciiDigits(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return "";
  return String(input).replace(/[۰-۹٠-٩]/g, (char) => PERSIAN_ARABIC_DIGIT_MAP[char] ?? char);
}

/**
 * Normalizes Persian and Arabic numerals to ASCII digits.
 * Strips non-digit characters except minus sign and decimal point.
 */
export function parsePersianDigits(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return "";
  return toAsciiDigits(input).replace(/[^0-9.]/g, "");
}

/**
 * Formats a number or numeric string with thousands separators and Persian digits.
 * e.g. 1250000 -> "۱,۲۵۰,۰۰۰"
 */
export function formatThousands(input: number | string | null | undefined): string {
  if (input === null || input === undefined || input === "") return "";
  const num = typeof input === "string" ? parseFloat(parsePersianDigits(input)) : Number(input);
  if (isNaN(num)) return "۰";
  return toPersianDigits(num.toLocaleString("en-US"));
}

export const formatNumber = formatThousands;

export type SupportedCurrency = "IRT" | "TOMAN" | "USD" | "EUR" | string;

/**
 * Formats monetary amounts with thousands separator, Persian digits, and currency label.
 */
export function formatCurrency(
  amount: number | string | null | undefined,
  currency: SupportedCurrency = "TOMAN",
  options?: { showUnit?: boolean }
): string {
  const num =
    typeof amount === "string"
      ? parseFloat(parsePersianDigits(amount)) || 0
      : Number(amount) || 0;
  const showUnit = options?.showUnit ?? true;
  const curr = String(currency || "TOMAN").toUpperCase();

  if (curr === "USD") {
    const usd = Math.round(num / USD_TO_IRR_RATE);
    const formatted = toPersianDigits(usd.toLocaleString("en-US"));
    return showUnit ? `${formatted} دلار` : formatted;
  }
  if (curr === "EUR") {
    const eur = Math.round(num / EUR_TO_IRR_RATE);
    const formatted = toPersianDigits(eur.toLocaleString("en-US"));
    return showUnit ? `${formatted} یورو` : formatted;
  }

  // TOMAN / IRT (default)
  const formatted = toPersianDigits(Math.round(num).toLocaleString("en-US"));
  return showUnit ? `${formatted} تومان` : formatted;
}

export function formatMoney(
  amountToman: number | string | null | undefined,
  currency: SupportedCurrency = "IRT"
): string {
  return formatCurrency(amountToman, currency, { showUnit: true });
}

/**
 * Compact Persian money abbreviation for chart axes / tight labels.
 * e.g. 3850000000 -> "۳.۸۵ م.م.ت" (میلیارد تومان), 1250000 -> "۱.۲۵ م.ت" (میلیون تومان)
 */
export function formatMoneyCompact(
  amountToman: number | string | null | undefined
): string {
  const num = typeof amountToman === "string" ? parseFloat(parsePersianDigits(amountToman)) || 0 : Number(amountToman) || 0;
  const abs = Math.abs(num);
  if (abs >= 1_000_000_000) {
    return `${toPersianDigits((num / 1_000_000_000).toFixed(2))} م.م.ت`;
  }
  if (abs >= 1_000_000) {
    return `${toPersianDigits((num / 1_000_000).toFixed(2))} م.ت`;
  }
  return formatMoney(num);
}

/**
 * Formats an ISO date string or Date object to localized Jalali date.
 * e.g. "۱۴۰۵/۰۹/۰۱" or with time "۱۴۰۵/۰۹/۰۱ - ۱۲:۰۰"
 */
export function formatJalaliDate(
  dateInput: string | Date | null | undefined,
  options?: { includeTime?: boolean }
): string {
  if (!dateInput) return "";
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(d.getTime())) return "";

  const dateFmt = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const dateStr = dateFmt.format(d);

  if (options?.includeTime) {
    const timeFmt = new Intl.DateTimeFormat("fa-IR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    return `${dateStr} - ${timeFmt.format(d)}`;
  }

  return dateStr;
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
