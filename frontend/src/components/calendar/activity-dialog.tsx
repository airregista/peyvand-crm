"use client";

import React, { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Calendar as CalendarIcon,
  Clock,
  Trash2,
  AlertTriangle,
  CheckSquare,
  PhoneCall,
  Users,
  FileText,
  Link as LinkIcon,
} from "lucide-react";
import { apiFetch, getApiErrorMessage } from "@/lib/api";
import { toPersianDigits } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ShamsiDatePicker } from "./shamsi-date-picker";
import { useToast } from "@/lib/use-toast";

interface ActivityDialogProps {
  activity?: any | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function ActivityDialog({
  activity,
  open,
  onOpenChange,
  onSuccess,
}: ActivityDialogProps) {
  const { toast } = useToast();
  const isEdit = !!activity?.id;

  const [title, setTitle] = useState("");
  const [type, setType] = useState("task");
  const [dueDate, setDueDate] = useState<Date>(new Date());
  const [dueTime, setDueTime] = useState("14:00");
  const [note, setNote] = useState("");
  const [isDone, setIsDone] = useState(false);

  // Linked Entity state
  const [entityType, setEntityType] = useState<string>("none");
  const [selectedEntityId, setSelectedEntityId] = useState<string>("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Queries for linkable entities
  const { data: customersData } = useQuery({
    queryKey: ["customers-link-list"],
    queryFn: () => apiFetch<any>("/customers?page=1&page_size=50"),
    enabled: open && entityType === "customer",
  });

  const { data: dealsData } = useQuery({
    queryKey: ["deals-link-list"],
    queryFn: () => apiFetch<any>("/deals/board"),
    enabled: open && entityType === "deal",
  });

  const { data: leadsData } = useQuery({
    queryKey: ["leads-link-list"],
    queryFn: () => apiFetch<any>("/leads?page=1&page_size=50"),
    enabled: open && entityType === "lead",
  });

  useEffect(() => {
    if (activity) {
      setTitle(activity.title || "");
      setType(activity.type || "task");
      const d = activity.due_date ? new Date(activity.due_date) : new Date();
      setDueDate(d);
      const hh = d.getHours().toString().padStart(2, "0");
      const mm = d.getMinutes().toString().padStart(2, "0");
      setDueTime(`${hh}:${mm}`);
      setNote(activity.note || "");
      setIsDone(!!activity.is_done);

      if (activity.customer_id) {
        setEntityType("customer");
        setSelectedEntityId(activity.customer_id);
      } else if (activity.deal_id) {
        setEntityType("deal");
        setSelectedEntityId(activity.deal_id);
      } else if (activity.lead_id) {
        setEntityType("lead");
        setSelectedEntityId(activity.lead_id);
      } else {
        setEntityType("none");
        setSelectedEntityId("");
      }
    } else {
      setTitle("");
      setType("task");
      setDueDate(new Date());
      setDueTime("14:00");
      setNote("");
      setIsDone(false);
      setEntityType("none");
      setSelectedEntityId("");
    }
    setError(null);
  }, [activity, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("لطفاً عنوان فعالیت را وارد نمایید.");
      return;
    }

    // Merge dueDate + dueTime into a single UTC ISO timestamp
    const [hh, mm] = dueTime.split(":").map(Number);
    const finalDate = new Date(dueDate);
    finalDate.setHours(isNaN(hh) ? 14 : hh, isNaN(mm) ? 0 : mm, 0, 0);

    const payload: any = {
      title: trimmedTitle,
      type,
      due_date: finalDate.toISOString(),
      note: note.trim() || null,
      is_done: isDone,
      customer_id: entityType === "customer" && selectedEntityId ? selectedEntityId : null,
      deal_id: entityType === "deal" && selectedEntityId ? selectedEntityId : null,
      lead_id: entityType === "lead" && selectedEntityId ? selectedEntityId : null,
    };

    setSubmitting(true);
    setError(null);
    try {
      if (isEdit) {
        await apiFetch(`/activities/${activity.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        toast({
          title: "فعالیت به‌روزرسانی شد",
          description: `تغییرات فعالیت «${trimmedTitle}» با موفقیت ذخیره گردید.`,
          variant: "success",
        });
      } else {
        await apiFetch("/activities", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast({
          title: "فعالیت ایجاد شد",
          description: `فعالیت «${trimmedTitle}» به تقویم کاری افزوده شد.`,
          variant: "success",
        });
      }

      onSuccess();
      onOpenChange(false);
    } catch (err: any) {
      setError(getApiErrorMessage(err, "خطا در ثبت فعالیت"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!activity?.id) return;
    setDeleting(true);
    try {
      await apiFetch(`/activities/${activity.id}`, {
        method: "DELETE",
      });
      toast({
        title: "فعالیت حذف شد",
        variant: "success",
      });
      setDeleteDialogOpen(false);
      onSuccess();
      onOpenChange(false);
    } catch (err: any) {
      toast({
        title: "خطا در حذف فعالیت",
        description: getApiErrorMessage(err, "امکان حذف فعالیت وجود ندارد"),
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
    }
  };

  const customerItems = customersData?.items ?? [];
  const dealItems: any[] = (dealsData?.stages ?? []).flatMap((col: any) => col.deals ?? []);
  const leadItems = leadsData?.items ?? [];

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg font-vazirmatn text-start">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold text-foreground">
              {isEdit ? "ویرایش فعالیت تقویم" : "ثبت وظیفه یا فعالیت جدید"}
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

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">
                عنوان فعالیت <span className="text-destructive">*</span>
              </label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: جلسه دمو با مشتری"
                className="text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">نوع فعالیت</label>
                <Select value={type} onValueChange={setType}>
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="task">وظیفه / کار</SelectItem>
                    <SelectItem value="call">تماس تلفنی</SelectItem>
                    <SelectItem value="meeting">جلسه حضوری/آنلاین</SelectItem>
                    <SelectItem value="note">یادداشت</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">ساعت انجام</label>
                <div className="relative">
                  <Clock className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    type="time"
                    value={dueTime}
                    onChange={(e) => setDueTime(e.target.value)}
                    className="ps-9 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">تاریخ سررسید (شمسی)</label>
              <ShamsiDatePicker
                value={dueDate}
                onChange={setDueDate}
                placeholder="انتخاب تاریخ سررسید..."
              />
            </div>

            {/* Linked Entity Selector */}
            <div className="space-y-2 p-3 rounded-2xl bg-muted/30 border border-border">
              <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                <LinkIcon className="h-3.5 w-3.5 text-primary" />
                <span>اتصال به موجودیت مرتبط</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Select
                  value={entityType}
                  onValueChange={(val) => {
                    setEntityType(val);
                    setSelectedEntityId("");
                  }}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue placeholder="نوع موجودیت" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">بدون اتصال</SelectItem>
                    <SelectItem value="customer">مشتری</SelectItem>
                    <SelectItem value="deal">معامله</SelectItem>
                    <SelectItem value="lead">سرنخ</SelectItem>
                  </SelectContent>
                </Select>

                {entityType === "customer" && (
                  <Select value={selectedEntityId} onValueChange={setSelectedEntityId}>
                    <SelectTrigger className="text-xs">
                      <SelectValue placeholder="انتخاب مشتری..." />
                    </SelectTrigger>
                    <SelectContent>
                      {customerItems.map((c: any) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name} {c.company_name ? `(${c.company_name})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                {entityType === "deal" && (
                  <Select value={selectedEntityId} onValueChange={setSelectedEntityId}>
                    <SelectTrigger className="text-xs">
                      <SelectValue placeholder="انتخاب معامله..." />
                    </SelectTrigger>
                    <SelectContent>
                      {dealItems.map((d: any) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                {entityType === "lead" && (
                  <Select value={selectedEntityId} onValueChange={setSelectedEntityId}>
                    <SelectTrigger className="text-xs">
                      <SelectValue placeholder="انتخاب سرنخ..." />
                    </SelectTrigger>
                    <SelectContent>
                      {leadItems.map((l: any) => (
                        <SelectItem key={l.id} value={l.id}>
                          {l.full_name} ({toPersianDigits(l.phone)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">یادداشت و شرح فعالیت</label>
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="توضیحات تکمیلی پیرامون این فعالیت..."
                rows={2}
                className="text-xs"
              />
            </div>

            <DialogFooter className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-2">
              {isEdit ? (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => setDeleteDialogOpen(true)}
                  className="w-full sm:w-auto gap-1.5 text-xs font-bold"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>حذف فعالیت</span>
                </Button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  className="text-xs font-bold"
                >
                  انصراف
                </Button>
                <Button type="submit" disabled={submitting} className="text-xs font-bold">
                  {submitting ? "در حال ذخیره..." : isEdit ? "ذخیره تغییرات" : "ثبت فعالیت"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Alert Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="font-vazirmatn text-start">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-extrabold text-foreground">
              حذف فعالیت از تقویم
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed">
              آیا از حذف این فعالیت اطمینان دارید؟ این عمل غیرقابل بازگشت است.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse gap-2">
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 text-xs font-bold"
            >
              {deleting ? "در حال حذف..." : "بله، حذف شود"}
            </AlertDialogAction>
            <AlertDialogCancel disabled={deleting} className="text-xs font-bold">
              انصراف
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
