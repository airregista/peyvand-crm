"use client";

import React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { validateEmail } from "@/lib/validations";
import { cn } from "@/lib/utils";

export interface EmailFieldProps {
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

export function EmailField({
  value,
  onChange,
  label = "ایمیل",
  error,
  required,
  disabled,
  placeholder = "name@company.com",
  className,
  id,
  name,
}: EmailFieldProps): React.JSX.Element {
  const isInvalidEmail =
    value.trim().length > 0 && !validateEmail(value).isValid;

  const displayError =
    error || (isInvalidEmail ? "فرمت ایمیل نامعتبر است" : undefined);

  return (
    <div className={cn("space-y-1.5 text-start", className)}>
      {label && (
        <Label htmlFor={id} className="text-xs font-bold text-foreground block">
          {label}
          {required && <span className="text-destructive ms-1">*</span>}
        </Label>
      )}
      <Input
        id={id}
        name={name}
        dir="ltr"
        type="email"
        inputMode="email"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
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
