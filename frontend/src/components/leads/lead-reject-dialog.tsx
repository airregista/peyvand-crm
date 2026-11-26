"use client";

import React, { useState } from "react";
import { XCircle, AlertTriangle } from "lucide-react";
import { apiFetch, getApiErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/lib/use-toast";

interface LeadRejectDialogProps {
  lead: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (updatedLead: any) => void;
}

const REASON_CATEGORIES = [
  "عدم تطابق ویژگی‌های درخواستی با محصول فعلی",
  "قیمت بالا / محدودیت بودجه متقاضی",
  "خرید از شرکت‌های رقیب",
  "انصراف یا عدم نیاز به محصول",
  "عدم پاسخگویی یا اطلاعات تماس نادرست",
  "سایر دلایل",
];

export function LeadRejectDialog({
  lead,
  open,
  onOpenChange,
  onSuccess,
}: LeadRejectDialogProps) {
  const { toast } = useToast();
  const [reasonCategory, setReasonCategory] = useState<string>(REASON_CATEGORIES[0]);
  const [notes, setNotes] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lead?.id) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await apiFetch(`/leads/${lead.id}/reject`, {
        method: "POST",
        body: JSON.stringify({
          lost_reason: reasonCategory,
          notes: notes.trim() || null,
        }),
      });

      toast({
        title: "سرنخ رد شد",
        description: `سرنخ ${lead.full_name || ""} با علت «${reasonCategory}» به وضعیت باخته منتقل گردید.`,
        variant: "destructive",
      });

      onSuccess(res);
      onOpenChange(false);
      setNotes("");
    } catch (err: any) {
      setError(getApiErrorMessage(err, "خطا در رد سرنخ"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md font-vazirmatn">
        <DialogHeader>
          <div className="mx-auto h-12 w-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mb-2">
            <XCircle className="h-6 w-6" />
          </div>
          <DialogTitle className="text-center text-base font-extrabold text-foreground">
            رد سرنخ و ثبت علت عدم موفقیت
          </DialogTitle>
        </DialogHeader>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-2xl bg-destructive/10 text-destructive text-xs font-bold flex items-center gap-2"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleReject} className="space-y-4">
          <div className="p-3 rounded-2xl bg-muted/40 border border-border text-xs space-y-1">
            <p className="font-extrabold text-foreground">{lead?.full_name}</p>
            <p className="text-muted-foreground">{lead?.phone}</p>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-foreground">
              دلیل رد سرنخ <span className="text-destructive">*</span>
            </Label>
            <Select value={reasonCategory} onValueChange={setReasonCategory}>
              <SelectTrigger className="text-xs">
                <SelectValue placeholder="انتخاب دلیل رد" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {REASON_CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-foreground">
              یادداشت تکمیلی (اختیاری)
            </Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="توضیحات تکمیلی یا علت انصراف مشتری..."
              rows={3}
              className="text-xs"
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="text-xs font-bold"
            >
              انصراف
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={submitting}
              className="text-xs font-bold"
            >
              {submitting ? "در حال ثبت..." : "تایید رد سرنخ"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
