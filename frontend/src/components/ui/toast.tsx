"use client";

import * as React from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { useToast, type ToastItem } from "@/lib/use-toast";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function Toaster() {
  const { toasts, dismiss } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      dir="rtl"
      className="fixed bottom-4 start-4 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none font-vazirmatn"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <ToastCard key={t.id} item={t} onDismiss={() => dismiss(t.id)} />
      ))}
    </div>
  );
}

function ToastCard({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: () => void;
}) {
  const { title, description, variant = "default" } = item;

  return (
    <div
      role="alert"
      className={cn(
        "pointer-events-auto flex items-start justify-between gap-3 p-4 rounded-2xl border shadow-lg backdrop-blur-sm transition-all duration-300 animate-in fade-in-0 slide-in-from-bottom-3",
        variant === "default" && "bg-card/95 border-border text-foreground",
        variant === "success" && "bg-card/95 border-success/40 text-foreground",
        variant === "destructive" && "bg-card/95 border-destructive/40 text-foreground"
      )}
    >
      <div className="flex items-start gap-3 flex-1 min-w-0">
        <div className="mt-0.5 shrink-0">
          {variant === "success" && (
            <CheckCircle2 className="h-4 w-4 text-success" />
          )}
          {variant === "destructive" && (
            <AlertCircle className="h-4 w-4 text-destructive" />
          )}
          {variant === "default" && (
            <Info className="h-4 w-4 text-primary" />
          )}
        </div>
        <div className="flex flex-col gap-1 min-w-0 flex-1">
          <p className="text-xs font-bold leading-snug">{title}</p>
          {description && (
            <p className="text-[11px] text-muted-foreground leading-relaxed break-words">
              {description}
            </p>
          )}
        </div>
      </div>
      <Button
        variant="ghost"
        size="icon"
        onClick={onDismiss}
        className="shrink-0 h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted"
        aria-label="بستن"
      >
        <X className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
