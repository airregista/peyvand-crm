"use client";

import React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toPersianDigits, parsePersianDigits } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export interface MoneyFieldProps {
  value: number;
  onChange: (value: number) => void;
  label?: string;
  currencyLabel?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  id?: string;
}

export function MoneyField({
  value,
  onChange,
  label = "مبلغ",
  currencyLabel = "تومان",
  error,
  required,
  disabled,
  placeholder = "۰",
  className,
  id,
}: MoneyFieldProps): React.JSX.Element {
  const formattedDisplay = value > 0 ? toPersianDigits(value.toLocaleString("en-US")) : "";

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawDigits = parsePersianDigits(e.target.value);
    const numeric = Number(rawDigits) || 0;
    onChange(numeric);
  };

  return (
    <div className={cn("space-y-1.5 text-start", className)}>
      <div className="flex items-center justify-between">
        {label && (
          <Label htmlFor={id} className="text-xs font-bold text-foreground block">
            {label}
            {required && <span className="text-destructive ms-1">*</span>}
          </Label>
        )}
        {currencyLabel && (
          <span className="text-[11px] text-muted-foreground font-medium">
            {currencyLabel}
          </span>
        )}
      </div>
      <Input
        id={id}
        dir="ltr"
        type="text"
        inputMode="numeric"
        value={formattedDisplay}
        onChange={handleChange}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        className={cn(
          "text-start font-bold",
          error && "border-destructive focus-visible:ring-destructive"
        )}
      />
      {value > 0 && !error && (
        <p className="text-[11px] text-muted-foreground">
          معادل: {toPersianDigits(value.toLocaleString("en-US"))} {currencyLabel}
        </p>
      )}
      {error && (
        <p role="alert" aria-live="assertive" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
