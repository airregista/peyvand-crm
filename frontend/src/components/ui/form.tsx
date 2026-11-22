import * as React from "react";
import { cn } from "@/lib/utils";

export const FormError = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, children, ...props }, ref) => {
  if (!children) return null;
  return (
    <p
      ref={ref}
      role="alert"
      aria-live="assertive"
      className={cn("text-xs font-bold text-destructive", className)}
      {...props}
    >
      {children}
    </p>
  );
});
FormError.displayName = "FormError";

export const FormBanner = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { variant?: "destructive" | "warning" | "success" }
>(({ className, variant = "destructive", children, ...props }, ref) => {
  if (!children) return null;
  const bgStyles =
    variant === "destructive"
      ? "bg-destructive/10 border-destructive/20 text-destructive"
      : variant === "warning"
      ? "bg-warning/10 border-warning/20 text-warning"
      : "bg-success/10 border-success/20 text-success";

  return (
    <div
      ref={ref}
      role="alert"
      aria-live="assertive"
      className={cn("p-3 rounded-2xl border text-xs font-bold flex items-center gap-2", bgStyles, className)}
      {...props}
    >
      {children}
    </div>
  );
});
FormBanner.displayName = "FormBanner";
