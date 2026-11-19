"use client";

import React, { useState } from "react";
import {
  X,
  Building2,
  Calendar,
  AlertTriangle,
  Clock,
  Save,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Tag,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatMoney, toPersianDigits } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

interface DealDetailSheetProps {
  deal: any;
  stages: any[];
  onClose: () => void;
  onUpdated: () => void;
  onTriggerLostModal: (deal: any) => void;
}

export function DealDetailSheet({
  deal,
  stages,
  onClose,
  onUpdated,
  onTriggerLostModal,
}: DealDetailSheetProps) {
  const [title, setTitle] = useState(deal.title);
  const [value, setValue] = useState(deal.value);
  const [stageId, setStageId] = useState(deal.stage_id);
  const [submitting, setSubmitting] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch(`/deals/${deal.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title,
          value: Number(value),
          stage_id: stageId,
        }),
      });
      onUpdated();
      onClose();
    } catch (err: any) {
      alert(err.detail || "خطا در به‌روزرسانی معامله.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkWon = async () => {
    try {
      await apiFetch(`/deals/${deal.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "won" }),
      });
      onUpdated();
      onClose();
    } catch (err: any) {
      alert(err.detail || "خطا در ثبت معامله موفق.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-background/80 backdrop-blur-sm animate-in fade-in-0 duration-200">
      <div
        className="w-full max-w-lg bg-card border-s border-border h-full flex flex-col shadow-2xl animate-in slide-in-from-right duration-300 font-vazirmatn"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-foreground">{deal.title}</h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-muted-foreground">مشتری: {deal.customer?.name}</span>
              {deal.is_rotten && (
                <Badge variant="destructive" className="gap-1 text-[10px]">
                  <AlertTriangle className="h-3 w-3" />
                  فرصت راکد
                </Badge>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Quick Actions */}
          <div className="p-3.5 rounded-2xl bg-muted/40 border border-border flex items-center justify-between">
            <span className="text-xs font-bold text-foreground">وضعیت جاری:</span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="accent"
                onClick={handleMarkWon}
                className="gap-1 text-[11px]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>موفق (Won)</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => {
                  onTriggerLostModal(deal);
                  onClose();
                }}
                className="gap-1 text-[11px]"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>باخت (Lost)</span>
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">عنوان معامله</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">ارزش معامله (تومان)</label>
            <Input
              type="number"
              dir="ltr"
              value={value}
              onChange={(e) => setValue(Number(e.target.value))}
              required
            />
            <p className="text-[11px] text-muted-foreground">
              معادل: {formatMoney(value)}
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">مرحله پایپ‌لاین</label>
            <select
              value={stageId}
              onChange={(e) => setStageId(e.target.value)}
              className="w-full h-11 rounded-2xl border border-input bg-card px-3 text-xs font-bold text-foreground focus:outline-none"
            >
              {stages.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.title} ({toPersianDigits(st.win_probability)}٪ احتمال برد)
                </option>
              ))}
            </select>
          </div>

          {deal.lost_reason_category && (
            <div className="p-3.5 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive space-y-1">
              <div className="text-xs font-bold">دلیل باخت ثبت شده:</div>
              <div className="text-xs">{deal.lost_reason_category}</div>
              {deal.lost_reason_notes && (
                <p className="text-[11px] opacity-80">{deal.lost_reason_notes}</p>
              )}
            </div>
          )}

          <div className="pt-4 flex justify-end">
            <Button type="submit" disabled={submitting}>
              <Save className="h-4 w-4 ms-1.5" />
              <span>ذخیره تغییرات</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Lost Reason Modal
interface LostReasonModalProps {
  deal: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function LostReasonModal({
  deal,
  open,
  onOpenChange,
  onSuccess,
}: LostReasonModalProps) {
  const [category, setCategory] = useState("قیمت بالا");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deal) return;
    setSubmitting(true);
    try {
      await apiFetch(`/deals/${deal.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: "lost",
          lost_reason_category: category,
          lost_reason_notes: notes || null,
        }),
      });
      onSuccess();
      onOpenChange(false);
    } catch (err: any) {
      alert(err.detail || "خطا در ثبت دلیل باخت.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto h-12 w-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mb-2">
            <XCircle className="h-6 w-6" />
          </div>
          <DialogTitle className="text-center">
            ثبت علت از دست رفتن معامله (Lost Reason)
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">علت اصلی باخت</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-11 rounded-2xl border border-input bg-muted/40 px-3 text-xs font-bold text-foreground focus:outline-none"
              required
            >
              <option value="قیمت بالا و عدم توافق مالی">قیمت بالا و عدم توافق مالی</option>
              <option value="عدم تطابق ویژگی‌های محصول با نیاز">عدم تطابق ویژگی‌ها با نیاز</option>
              <option value="انتخاب رقیب تجاری">انتخاب رقیب تجاری</option>
              <option value="انصراف کلی خریدار از پروژه">انصراف کلی خریدار از پروژه</option>
              <option value="عدم پاسخگویی و در دسترس نبودن مشتری">عدم پاسخگویی مشتری</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">توضیحات تکمیلی (اختیاری)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="نکات یا بازخورد مشتری را بنویسید..."
              rows={3}
              className="w-full rounded-2xl border border-input bg-card p-3 text-xs font-bold text-foreground focus:outline-none"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              انصراف
            </Button>
            <Button type="submit" variant="destructive" disabled={submitting}>
              ثبت و بستن به عنوان باخت
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
