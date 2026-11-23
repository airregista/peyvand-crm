"use client";

import React, { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MoneyField } from "@/components/shared/money-field";
import { apiFetch, getApiErrorMessage } from "@/lib/api";
import { useToast } from "@/lib/use-toast";
import { Target, Loader2 } from "lucide-react";

export interface EditUserQuotaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  userName: string;
  currentQuota?: number | null;
  onSuccess?: (updatedQuota: number) => void;
}

export type EditUserQuotaModalProps = EditUserQuotaDialogProps;

export function EditUserQuotaDialog({
  open,
  onOpenChange,
  userId,
  userName,
  currentQuota,
  onSuccess,
}: EditUserQuotaDialogProps) {
  const [quota, setQuota] = useState<number>(currentQuota ?? 0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (open) {
      setQuota(currentQuota ?? 0);
    }
  }, [open, currentQuota]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (quota <= 0) {
      toast({
        title: "خطا در ثبت سهمیه",
        description: "مبلغ سهمیه باید مقداری مثبت و بزرگتر از صفر باشد.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch(`/analytics/quotas/${userId}`, {
        method: "PUT",
        body: JSON.stringify({ monthly_quota: quota }),
      });

      toast({
        title: "سهمیه ماهانه ذخیره شد",
        description: `سهمیه فروش برای ${userName} با موفقیت به‌روزرسانی شد.`,
        variant: "success",
      });

      queryClient.invalidateQueries({ queryKey: ["analytics"] });
      queryClient.invalidateQueries({ queryKey: ["reporting"] });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });

      onSuccess?.(quota);
      onOpenChange(false);
    } catch (err) {
      toast({
        title: "خطا در ذخیره‌سازی سهمیه",
        description: getApiErrorMessage(err),
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px] font-vazirmatn text-right" dir="rtl">
        <DialogHeader className="text-right">
          <div className="flex items-center gap-2 mb-1">
            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Target className="h-4 w-4" />
            </div>
            <DialogTitle className="text-sm font-bold text-foreground">
              تنظیم سهمیه فروش ماهانه (تارگت)
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
            مبلغ هدف ماهانه برای ارزیابی پیشرفت و درصد تحقق کارشناس تعیین می‌شود.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="p-3 rounded-xl bg-muted/30 border border-border/50 text-xs text-foreground flex items-center justify-between">
            <span className="text-muted-foreground">کارشناس فروش:</span>
            <span className="font-bold">{userName}</span>
          </div>

          <div className="space-y-1">
            <MoneyField
              label="سهمیه فروش هدف (تومان)"
              value={quota}
              onChange={(val) => setQuota(val)}
              placeholder="مثال: ۵۰,۰۰۰,۰۰۰"
              currencyLabel="تومان"
              required
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t border-border/40">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
              className="text-xs font-bold"
            >
              انصراف
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || quota <= 0}
              className="text-xs font-bold"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 ms-1.5 animate-spin" />
                  <span>در حال ذخیره...</span>
                </>
              ) : (
                <span>ذخیره سهمیه</span>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export const EditUserQuotaModal = EditUserQuotaDialog;
