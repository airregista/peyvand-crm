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
  RotateCcw,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { formatMoney, toPersianDigits, parsePersianDigits } from "@/lib/formatters";
import { useToast } from "@/lib/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  const { user } = useAuth();
  const { toast } = useToast();

  const [title, setTitle] = useState(deal.title);
  const [value, setValue] = useState<number>(Number(deal.value) || 0);
  const [stageId, setStageId] = useState(deal.stage_id);
  const [submitting, setSubmitting] = useState(false);

  const isTerminal = deal.status === "won" || deal.status === "lost";
  const canReopen = user?.role === "admin" || user?.role === "sales_manager";

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch(`/deals/${deal.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: title.trim(),
          value: Number(value) || 0,
          stage_id: stageId,
        }),
      });
      onUpdated();
      onClose();
      toast({
        title: "تغییرات معامله ذخیره شد",
        description: `اطلاعات «${title}» به‌روزرسانی گردید`,
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در به‌روزرسانی معامله",
        description: err.detail || "مشکلی در ذخیره رخ داد",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkWon = async () => {
    if (isTerminal) return;
    try {
      await apiFetch(`/deals/${deal.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "won" }),
      });
      onUpdated();
      onClose();
      toast({
        title: "معامله با موفقیت برنده شد! 🎉",
        description: "وضعیت این فرصت فروش به «موفق» تغییر یافت",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در ثبت معامله موفق",
        description: err.detail || "مشکلی رخ داده است",
        variant: "destructive",
      });
    }
  };

  const handleReopenDeal = async () => {
    try {
      await apiFetch(`/deals/${deal.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "open" }),
      });
      onUpdated();
      onClose();
      toast({
        title: "معامله مجدداً بازگشایی شد",
        description: "فرصت فروش به چرخه فعال پایپ‌لاین بازگشت",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در بازگشایی معامله",
        description: err.detail || "مجوز کافی برای بازگشایی ندارید",
        variant: "destructive",
      });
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
          {/* Quick Actions & Status Badge */}
          <div className="p-4 rounded-3xl bg-muted/30 border border-border space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground">وضعیت جاری:</span>
              {deal.status === "won" && (
                <Badge variant="default" className="bg-emerald-600 text-white gap-1 font-black text-xs px-2.5 py-1">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>موفق (برنده)</span>
                </Badge>
              )}
              {deal.status === "lost" && (
                <Badge variant="destructive" className="gap-1 font-black text-xs px-2.5 py-1">
                  <XCircle className="h-3.5 w-3.5" />
                  <span>باخت (از دست رفته)</span>
                </Badge>
              )}
              {(!deal.status || deal.status === "open") && (
                <Badge variant="secondary" className="gap-1 font-black text-xs px-2.5 py-1">
                  <TrendingUp className="h-3.5 w-3.5 text-primary" />
                  <span>در جریان</span>
                </Badge>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1 border-t border-border/50">
              {isTerminal ? (
                canReopen ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleReopenDeal}
                    className="gap-1.5 text-xs text-amber-600 border-amber-500/30 hover:bg-amber-500/10 h-9"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>بازگشایی مجدد معامله</span>
                  </Button>
                ) : (
                  <span className="text-[11px] text-muted-foreground">
                    معامله بسته شده است (تغییر وضعیت فقط توسط مدیر)
                  </span>
                )
              ) : (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="accent"
                    onClick={handleMarkWon}
                    className="gap-1 text-[11px] h-9"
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
                    className="gap-1 text-[11px] h-9"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>باخت (Lost)</span>
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">عنوان معامله</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">ارزش معامله (تومان)</label>
            <Input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={value ? toPersianDigits(value.toLocaleString("en-US")) : ""}
              onChange={(e) => {
                const rawDigits = parsePersianDigits(e.target.value);
                setValue(Number(rawDigits) || 0);
              }}
              required
            />
            {value > 0 && (
              <p className="text-[11px] font-bold text-muted-foreground bg-muted/60 px-3 py-1.5 rounded-xl flex items-center justify-between">
                <span>معادل:</span>
                <span className="text-foreground">{formatMoney(value)}</span>
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">مرحله پایپ‌لاین</label>
            <Select value={stageId} onValueChange={setStageId}>
              <SelectTrigger className="h-11 rounded-2xl">
                <SelectValue placeholder="انتخاب مرحله..." />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {stages.map((st) => (
                    <SelectItem key={st.id} value={st.id}>
                      {st.title} ({toPersianDigits(st.win_probability)}٪ احتمال برد)
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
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
  const { toast } = useToast();
  const [category, setCategory] = useState("قیمت بالا و عدم توافق مالی");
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
          lost_reason_notes: notes.trim() || null,
        }),
      });
      onSuccess();
      onOpenChange(false);
      toast({
        title: "معامله به عنوان باخت ثبت گردید",
        description: `علت باخت: ${category}`,
        variant: "destructive",
      });
    } catch (err: any) {
      toast({
        title: "خطا در ثبت دلیل باخت",
        description: err.detail || "مشکلی رخ داده است",
        variant: "destructive",
      });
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
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="h-11 rounded-2xl">
                <SelectValue placeholder="انتخاب علت باخت..." />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="قیمت بالا و عدم توافق مالی">قیمت بالا و عدم توافق مالی</SelectItem>
                  <SelectItem value="عدم تطابق ویژگی‌های محصول با نیاز">عدم تطابق ویژگی‌ها با نیاز</SelectItem>
                  <SelectItem value="انتخاب رقیب تجاری">انتخاب رقیب تجاری</SelectItem>
                  <SelectItem value="انصراف کلی خریدار از پروژه">انصراف کلی خریدار از پروژه</SelectItem>
                  <SelectItem value="عدم پاسخگویی و در دسترس نبودن مشتری">عدم پاسخگویی مشتری</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">توضیحات تکمیلی (اختیاری)</label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="نکات یا بازخورد مشتری را بنویسید..."
              rows={3}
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
