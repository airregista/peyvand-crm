import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  persianDigits?: boolean;
}

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
const ARABIC_DIGITS: Record<string, string> = {
  "٠": "۰", "١": "۱", "٢": "۲", "٣": "۳", "٤": "۴",
  "٥": "۵", "٦": "۶", "٧": "۷", "٨": "۸", "٩": "۹",
};

/**
 * Converts Latin ASCII digits (0-9) and Arabic digits to Persian Unicode digits (۰-۹).
 */
export function toPersianDigits(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return "";
  return String(input)
    .replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)])
    .replace(/[٠-٩]/g, (d) => ARABIC_DIGITS[d] ?? d);
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, persianDigits, value, defaultValue, onChange, onInput, ...props }, ref) => {
    // Digits are converted unless explicitly disabled (persianDigits === false)
    // or for non-Persian fields like password, email, url, file
    const shouldConvert =
      persianDigits ??
      (type !== "password" && type !== "email" && type !== "url" && type !== "file");

    const effectiveType = type === "number" && shouldConvert ? "text" : type;
    const effectiveInputMode =
      type === "number" && shouldConvert ? (props.inputMode || "numeric") : props.inputMode;

    const displayValue =
      shouldConvert && typeof value === "string"
        ? toPersianDigits(value)
        : shouldConvert && typeof value === "number"
        ? toPersianDigits(value)
        : value;

    const displayDefaultValue =
      shouldConvert && typeof defaultValue === "string"
        ? toPersianDigits(defaultValue)
        : shouldConvert && typeof defaultValue === "number"
        ? toPersianDigits(defaultValue)
        : defaultValue;

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (shouldConvert && e.target.value) {
        const start = e.target.selectionStart;
        const end = e.target.selectionEnd;
        const converted = toPersianDigits(e.target.value);
        if (converted !== e.target.value) {
          e.target.value = converted;
          if (start !== null && end !== null) {
            try {
              e.target.setSelectionRange(start, end);
            } catch {}
          }
        }
      }
      onChange?.(e);
    };

    return (
      <input
        type={effectiveType}
        inputMode={effectiveInputMode}
        value={displayValue}
        defaultValue={displayDefaultValue}
        onChange={handleChange}
        className={cn(
          "flex h-11 w-full rounded-2xl border border-input bg-muted/40 px-4 py-2 text-xs font-bold ring-offset-background file:border-0 file:bg-transparent file:text-xs file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
