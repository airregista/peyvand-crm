"use client";

import React from "react";
import { Input } from "@/components/ui/input";
import { normalizePhone } from "@/lib/validations";
import { cn } from "@/lib/utils";

export interface PhoneFieldProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  id?: string;
  name?: string;
}

export function PhoneField({
  value,
  onChange,
  label = "شماره تماس",
  error,
  required,
  disabled,
  placeholder = "۰۹۱۲۳۴۵۶۷۸۹",
  className,
  id,
  name,
}: PhoneFieldProps): React.JSX.Element {
  const isInvalidLengthOrPrefix =
    value.length > 0 && (value.length !== 11 || !value.startsWith("09"));

  const displayError =
    error ||
    (isInvalidLengthOrPrefix
      ? "شماره باید ۱۱ رقم باشد و با ۰۹ شروع شود"
      : undefined);

  return (
    <div className={cn("space-y-1.5 text-right", className)}>
      {label && (
        <label htmlFor={id} className="text-xs font-bold text-foreground block">
          {label}
          {required && <span className="text-destructive ms-1">*</span>}
        </label>
      )}
      <Input
        id={id}
        name={name}
        dir="ltr"
        type="tel"
        inputMode="tel"
        value={value}
        onChange={(e) => onChange(normalizePhone(e.target.value))}
        onPaste={(e) => {
          e.preventDefault();
          const text = e.clipboardData.getData("text");
          onChange(normalizePhone(text));
        }}
        placeholder={placeholder}
        maxLength={11}
        disabled={disabled}
        required={required}
        className={cn(
          displayError && "border-destructive focus-visible:ring-destructive"
        )}
      />
      {displayError && (
        <p role="alert" aria-live="assertive" className="text-xs text-destructive">
          {displayError}
        </p>
      )}
    </div>
  );
}
