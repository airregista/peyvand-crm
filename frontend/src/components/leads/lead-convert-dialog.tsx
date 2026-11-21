"use client";

import React, { useState } from "react";
import {
  UserCheck,
  Briefcase,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

interface LeadConvertDialogProps {
  lead: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function LeadConvertDialog({
  lead,
  open,
  onOpenChange,
  onSuccess,
}: LeadConvertDialogProps) {
  const [createDeal, setCreateDeal] = useState(true);
  const [dealTitle, setDealTitle] = useState(
    lead ? `معامله فروش با ${lead.full_name}` : ""
  );
  const [dealAmount, setDealAmount] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lead) return;
    setError(null);
    setSubmitting(true);

    try {
      await apiFetch(`/leads/${lead.id}/convert`, {
        method: "POST",
        body: JSON.stringify({
          create_deal: createDeal,
          deal_title: createDeal ? dealTitle : undefined,
          deal_amount: createDeal ? Number(dealAmount) : undefined,
        }),
      });

      onSuccess();
      onOpenChange(false);
    } catch (err: any) {
      setError(err.detail || "خطا در تبدیل سرنخ.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto h-12 w-12 rounded-2xl bg-success/10 text-success flex items-center justify-center mb-2">
            <UserCheck className="h-6 w-6" />
          </div>
          <DialogTitle className="text-center">
            تبدیل سرنخ به مشتری و فرصت فروش
          </DialogTitle>
        </DialogHeader>

        {error && (
          <div className="p-3 rounded-2xl bg-destructive/10 text-destructive text-xs font-bold flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleConvert} className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-muted/40 border border-border text-xs space-y-1">
            <div className="font-extrabold text-foreground">{lead?.full_name}</div>
            <div className="text-muted-foreground">{lead?.phone}</div>
            {lead?.company_name && (
              <div className="text-muted-foreground">{lead?.company_name}</div>
            )}
          </div>

          <div className="flex items-center justify-between p-3 rounded-2xl border border-border bg-card">
            <div className="space-y-0.5">
              <label className="text-xs font-bold text-foreground block">
                ایجاد معامله اولیه در پایپ‌لاین
              </label>
              <p className="text-[11px] text-muted-foreground">
                همزمان با تشکیل پرونده مشتری، یک کارت معامله ایجاد شود.
              </p>
            </div>
            {/* shortcut: no ui/checkbox primitive exists; native checkbox, migrate when a house Checkbox lands */}
            <input
              type="checkbox"
              checked={createDeal}
              onChange={(e) => setCreateDeal(e.target.checked)}
              className="h-5 w-5 rounded-lg border-input text-primary focus:ring-ring"
            />
          </div>

          {createDeal && (
            <div className="space-y-3 pt-1">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">عنوان معامله</label>
                <Input
                  value={dealTitle}
                  onChange={(e) => setDealTitle(e.target.value)}
                  placeholder="مثال: قرارداد فروش تجهیزات"
                  required={createDeal}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">
                  ارزش تقریبی معامله (تومان)
                </label>
                <Input
                  type="number"
                  dir="ltr"
                  value={dealAmount || ""}
                  onChange={(e) => setDealAmount(Number(e.target.value))}
                  placeholder="0"
                />
              </div>
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              انصراف
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "در حال ثبت..." : "تایید و تبدیل سرنخ"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
