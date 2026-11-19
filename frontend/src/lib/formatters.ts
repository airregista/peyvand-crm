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
