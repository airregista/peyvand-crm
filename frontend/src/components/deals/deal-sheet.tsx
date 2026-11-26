"use client";

import React, { useState, useContext } from "react";
import { QueryClientContext } from "@tanstack/react-query";
import {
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
  Trophy,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, getApiErrorMessage } from "@/lib/api";
import { formatMoney, toPersianDigits, parsePersianDigits } from "@/lib/formatters";
import { useToast } from "@/lib/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { MoneyField } from "@/components/shared/money-field";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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
  const queryClient = useContext(QueryClientContext);

  const [title, setTitle] = useState(deal.title);
  const [value, setValue] = useState<number>(Number(deal.value) || 0);
  const [stageId, setStageId] = useState(deal.stage_id);
  const [submitting, setSubmitting] = useState(false);
  const [confirmWonOpen, setConfirmWonOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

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
      queryClient?.invalidateQueries({ queryKey: ["pipeline-board"] });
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
        description: getApiErrorMessage(err, "مشکلی در ذخیره رخ داد"),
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
      queryClient?.invalidateQueries({ queryKey: ["pipeline-board"] });
      onUpdated();
      onClose();
      toast({
        title: "معامله با موفقیت برنده شد!",
        description: "وضعیت این فرصت فروش به «موفق» تغییر یافت",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در ثبت معامله موفق",
        description: getApiErrorMessage(err, "مشکلی رخ داده است"),
        variant: "destructive",
      });
    } finally {
      setConfirmWonOpen(false);
    }
  };

  const handleDeleteDeal = async () => {
    setDeleting(true);
    try {
      await apiFetch(`/deals/${deal.id}`, {
        method: "DELETE",
      });
      queryClient?.invalidateQueries({ queryKey: ["pipeline-board"] });
      onUpdated();
      onClose();
      toast({
        title: "معامله با موفقیت حذف شد",
        description: `معامله «${deal.title}» به سطل بازیافت منتقل گردید`,
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در حذف معامله",
        description: getApiErrorMessage(err, "خطایی در حذف معامله رخ داد."),
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  };

  const handleReopenDeal = async () => {
    try {
      await apiFetch(`/deals/${deal.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "open" }),
      });
      queryClient?.invalidateQueries({ queryKey: ["pipeline-board"] });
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
        description: getApiErrorMessage(err, "مجوز کافی برای بازگشایی ندارید"),
        variant: "destructive",
      });
    }
  };

  const isLocked = isTerminal && !canReopen;

  return (
    <Sheet open={true} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full max-w-lg p-0 flex flex-col h-full max-h-screen overflow-hidden bg-card border-s border-border shadow-2xl font-vazirmatn text-start">
        {/* Header */}
        <SheetHeader className="p-6 pe-12 border-b border-border flex flex-row items-center justify-between text-start space-y-0 shrink-0">
          <div>
            <SheetTitle className="text-base font-extrabold text-foreground">{deal.title}</SheetTitle>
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
        </SheetHeader>

        {/* Body */}
        <form onSubmit={handleSave} className="min-h-0 flex-1 overflow-y-auto p-6 space-y-5">
          {/* Quick Actions & Status Badge */}
          <div className="p-4 rounded-3xl bg-muted/30 border border-border space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground">وضعیت جاری:</span>
              {deal.status === "won" && (
                <Badge variant="success" className="gap-1 font-black text-xs px-2.5 py-1">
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
                    className="gap-1.5 text-xs text-warning border-warning/30 hover:bg-warning/10 h-9"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>بازگشایی مجدد معامله</span>
                  </Button>
                ) : (
                  <span className="text-[11px] text-muted-foreground">
                    معامله نهایی شده است (ویرایش و بازگشایی فقط توسط مدیر)
                  </span>
                )
              ) : (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="accent"
                    onClick={() => setConfirmWonOpen(true)}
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

          {isLocked && (
            <div className="p-3 rounded-2xl bg-muted/60 border border-border text-[11px] text-muted-foreground flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-warning flex-shrink-0" />
              <span>این معامله نهایی شده است. ویرایش اطلاعات تنها برای مدیران سیستم مجاز است.</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-foreground">عنوان معامله</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} disabled={isLocked} required />
          </div>

          <MoneyField
            value={value}
            onChange={setValue}
            label="ارزش معامله"
            currencyLabel="تومان"
            disabled={isLocked}
            required
          />

          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-foreground">مرحله پایپ‌لاین</Label>
            <Select value={stageId} onValueChange={setStageId} disabled={isLocked}>
              <SelectTrigger className="h-11 rounded-2xl" aria-label="انتخاب مرحله پایپ‌لاین">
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

          <div className="pt-4 flex items-center justify-between border-t border-border/50">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setConfirmDeleteOpen(true)}
              className="gap-1.5 text-xs h-10 px-3 rounded-2xl"
            >
              <Trash2 className="h-4 w-4" />
              <span>حذف معامله</span>
            </Button>

            {!isLocked && (
              <Button type="submit" disabled={submitting} className="h-10 px-4 rounded-2xl">
                <Save className="h-4 w-4 ms-1.5" />
                <span>ذخیره تغییرات</span>
              </Button>
            )}
          </div>
        </form>

        {/* Won Confirmation Alert Dialog */}
        <AlertDialog open={confirmWonOpen} onOpenChange={setConfirmWonOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>تایید معامله موفق (Won)</AlertDialogTitle>
              <AlertDialogDescription>
                آیا از ثبت معامله «{deal.title}» به عنوان معامله موفق (Won) اطمینان دارید؟ با ثبت برد، این معامله نهایی شده و از جریان کاریز فعال خارج می‌گردد.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>انصراف</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleMarkWon}
                className="bg-success hover:bg-success/90 text-success-foreground"
              >
                تایید و ثبت برد
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Delete Confirmation Alert Dialog */}
        <AlertDialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>حذف معامله</AlertDialogTitle>
              <AlertDialogDescription>
                آیا از حذف معامله «{deal.title}» و انتقال آن به سطل بازیافت اطمینان دارید؟ در صورت وجود فعالیت باز روی این معامله، ابتدا باید آن را تکمیل نمایید.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>انصراف</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteDeal}
                disabled={deleting}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {deleting ? "در حال حذف..." : "حذف معامله"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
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
            <Label className="text-xs font-bold text-foreground">علت اصلی باخت</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="h-11 rounded-2xl" aria-label="انتخاب علت اصلی باخت">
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
            <Label className="text-xs font-bold text-foreground">توضیحات تکمیلی (اختیاری)</Label>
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
