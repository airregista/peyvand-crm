// Persian Localization & Formatting Utilities matching template/peyvand_crm.tsx
const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function toPersianDigits(input: number | string | null | undefined): string {
  if (input === null || input === undefined) return "";
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function formatMoney(amountToman: number | string | null | undefined, currency: "IRT" | "USD" | "EUR" = "IRT"): string {
  const num = typeof amountToman === "string" ? parseFloat(amountToman) || 0 : Number(amountToman) || 0;
  if (currency === "USD") {
    const usd = Math.round(num / 65000);
    return `${toPersianDigits(usd.toLocaleString("en-US"))} دلار`;
  }
  if (currency === "EUR") {
    const eur = Math.round(num / 70000);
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
