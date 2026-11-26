"use client";

import React, { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  User,
  Phone,
  Mail,
  Building2,
  Calendar,
  Clock,
  UserCheck,
  XCircle,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Save,
  Activity as ActivityIcon,
  PhoneCall,
  CheckSquare,
  Users,
  Trash2,
} from "lucide-react";
import { apiFetch, getApiErrorMessage } from "@/lib/api";
import { toPersianDigits } from "@/lib/formatters";
import { statusLabelMap, priorityLabelMap } from "@/lib/label-maps";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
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
  SheetDescription,
} from "@/components/ui/sheet";
import { useToast } from "@/lib/use-toast";

interface LeadDetailSheetProps {
  lead: any | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConvert: (lead: any) => void;
  onReject: (lead: any) => void;
  onStatusChange: (leadId: string, status: string) => void;
  onLeadUpdated?: (updatedLead: any) => void;
  canDelete?: boolean;
  onDelete?: (lead: any) => void;
}

const activityTypeMeta: Record<string, { label: string; icon: any; color: string }> = {
  task: { label: "وظیفه", icon: CheckSquare, color: "text-info bg-info/10" },
  call: { label: "تماس", icon: PhoneCall, color: "text-success bg-success/10" },
  meeting: { label: "جلسه", icon: Users, color: "text-info bg-info/10" },
  note: { label: "یادداشت", icon: FileText, color: "text-warning bg-warning/10" },
};

export function LeadDetailSheet({
  lead,
  open,
  onOpenChange,
  onConvert,
  onReject,
  onStatusChange,
  onLeadUpdated,
  canDelete = false,
  onDelete,
}: LeadDetailSheetProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [notes, setNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [pendingStatusConfirm, setPendingStatusConfirm] = useState<"contacted" | "qualified" | null>(null);

  useEffect(() => {
    if (lead) {
      setNotes(lead.notes || "");
    }
  }, [lead]);

  // Query activities linked to this lead
  const { data: activitiesData, isLoading: loadingActivities, refetch: refetchActivities } = useQuery({
    queryKey: ["lead-activities", lead?.id],
    queryFn: () => apiFetch<any>(`/activities?lead_id=${lead?.id}`),
    enabled: open && !!lead?.id,
  });

  const activities: any[] = activitiesData?.items ?? (Array.isArray(activitiesData) ? activitiesData : []);

  const handleSaveNotes = async () => {
    if (!lead?.id) return;
    setSavingNotes(true);
    try {
      const updated = await apiFetch(`/leads/${lead.id}`, {
        method: "PATCH",
        body: JSON.stringify({ notes: notes.trim() || null }),
      });
      toast({
        title: "یادداشت ذخیره شد",
        variant: "success",
      });
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      onLeadUpdated?.(updated);
    } catch (err: any) {
      toast({
        title: "خطا در ذخیره یادداشت",
        description: getApiErrorMessage(err, "امکان به‌روزرسانی یادداشت وجود ندارد"),
        variant: "destructive",
      });
    } finally {
      setSavingNotes(false);
    }
  };

  const formatPersianTime = (isoString?: string) => {
    if (!isoString) return "";
    try {
      const d = new Date(isoString);
      const hours = d.getHours().toString().padStart(2, "0");
      const minutes = d.getMinutes().toString().padStart(2, "0");
      return toPersianDigits(`${hours}:${minutes}`);
    } catch {
      return "";
    }
  };

  const formatPersianDate = (isoString?: string) => {
    if (!isoString) return "";
    try {
      return new Date(isoString).toLocaleDateString("fa-IR");
    } catch {
      return "";
    }
  };

  if (!lead) return null;

  const statusMeta = statusLabelMap[lead.status] || {
    label: lead.status,
    variant: "secondary" as const,
  };
  const priorityMeta = priorityLabelMap[lead.priority] || {
    label: lead.priority,
    color: "bg-muted text-muted-foreground",
  };

  const isConverted = lead.status === "converted";
  const isLost = lead.status === "lost";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="w-full sm:max-w-md overflow-y-auto p-6 space-y-6 font-vazirmatn text-start"
      >
        <SheetHeader className="text-start space-y-2 border-b border-border/60 pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Badge variant={statusMeta.variant} className="text-xs font-bold">
                {statusMeta.label}
              </Badge>
              <Badge variant="outline" className={`text-xs font-bold ${priorityMeta.color}`}>
                اولویت: {priorityMeta.label}
              </Badge>
            </div>
            {(lead.assigned_to_name || lead.assigned_to?.full_name) && (
              <span className="text-[11px] text-muted-foreground font-bold">
                مسئول: {lead.assigned_to_name || lead.assigned_to?.full_name}
              </span>
            )}
          </div>

          <SheetTitle className="text-lg font-black text-foreground">
            {lead.full_name}
          </SheetTitle>
          <SheetDescription className="text-xs text-muted-foreground">
            شناسه پرونده سرنخ و خط زمانی فعالیت‌های پیگیری
          </SheetDescription>
        </SheetHeader>

        {/* Contact info card */}
        <Card className="p-4 border-border bg-card space-y-3">
          <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
            <Phone className="h-4 w-4 text-primary shrink-0" />
            <span className="font-bold text-foreground font-mono">{toPersianDigits(lead.phone)}</span>
          </div>

          {lead.email && (
            <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
              <Mail className="h-4 w-4 text-primary shrink-0" />
              <span>{lead.email}</span>
            </div>
          )}

          {lead.company_name && (
            <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
              <Building2 className="h-4 w-4 text-primary shrink-0" />
              <span>شرکت: {lead.company_name}</span>
            </div>
          )}

          {lead.source && (
            <div className="text-[11px] text-muted-foreground pt-1 border-t border-border/50">
              منبع ورودی: <span className="font-bold text-foreground">{lead.source}</span>
            </div>
          )}

          {isLost && lead.lost_reason && (
            <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>دلیل رد سرنخ:</span>
              </div>
              <p className="text-[11px] leading-relaxed">{lead.lost_reason}</p>
            </div>
          )}
        </Card>

        {/* Action Buttons */}
        <div className="space-y-2">
          <p className="text-xs font-bold text-foreground">عملیات چرخه فروش</p>
          <div className="flex flex-wrap gap-2">
            {!isConverted && (
              <Button
                size="sm"
                variant="accent"
                onClick={() => {
                  onConvert(lead);
                }}
                className="gap-1.5 text-xs font-bold"
              >
                <UserCheck className="h-4 w-4" />
                <span>تبدیل به مشتری</span>
              </Button>
            )}

            {!isConverted && !isLost && (
              <Button
                size="sm"
                variant="destructive"
                onClick={() => {
                  onReject(lead);
                }}
                className="gap-1.5 text-xs font-bold"
              >
                <XCircle className="h-4 w-4" />
                <span>رد سرنخ با دلیل</span>
              </Button>
            )}

            {!isConverted && !isLost && lead.status !== "contacted" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPendingStatusConfirm("contacted")}
                className="text-xs font-bold"
              >
                تماس اولیه
              </Button>
            )}

            {!isConverted && !isLost && lead.status !== "qualified" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPendingStatusConfirm("qualified")}
                className="text-xs font-bold text-warning"
              >
                واجد شرایط
              </Button>
            )}

            {canDelete && onDelete && (
              <Button
                size="sm"
                variant="outline"
                disabled={isConverted}
                onClick={() => onDelete(lead)}
                aria-label={`حذف سرنخ ${lead.full_name}`}
                title={
                  isConverted
                    ? "امکان حذف سرنخ تبدیل‌شده به مشتری وجود ندارد"
                    : "انتقال سرنخ به سطل بازیافت"
                }
                className="gap-1.5 text-xs font-bold text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>حذف سرنخ</span>
              </Button>
            )}
          </div>
        </div>

        {/* Pre-action confirmation dialog for quick status change (FR-025) */}
        <AlertDialog
          open={pendingStatusConfirm !== null}
          onOpenChange={(isOpen) => {
            if (!isOpen) setPendingStatusConfirm(null);
          }}
        >
          <AlertDialogContent dir="rtl" className="text-start">
            <AlertDialogHeader>
              <AlertDialogTitle>
                {pendingStatusConfirm === "contacted"
                  ? "تایید ثبت تماس اولیه"
                  : "تایید تغییر وضعیت به واجد شرایط"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                آیا از تغییر وضعیت سرنخ «{lead.full_name}» به «
                {pendingStatusConfirm === "contacted" ? "تماس اولیه" : "واجد شرایط"}» اطمینان دارید؟
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>انصراف</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (pendingStatusConfirm) {
                    onStatusChange(lead.id, pendingStatusConfirm);
                    setPendingStatusConfirm(null);
                  }
                }}
                className="bg-primary text-primary-foreground hover:bg-primary/90"
              >
                تایید و ثبت
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Editable Notes Section */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-primary" />
              <span>یادداشت کارشناس</span>
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={handleSaveNotes}
              disabled={savingNotes}
              className="gap-1.5 h-7 text-[11px] font-bold"
            >
              <Save className="h-3 w-3" />
              <span>{savingNotes ? "در حال ذخیره..." : "ذخیره یادداشت"}</span>
            </Button>
          </div>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="یادداشت‌های مذاکرات، نیازها و پیگیری‌ها..."
            rows={4}
            className="text-xs leading-relaxed"
          />
        </div>

        {/* Activity Timeline Section */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <ActivityIcon className="h-4 w-4 text-primary" />
              <span>خط زمانی فعالیت‌ها و وظایف</span>
            </span>
            <span className="text-[10px] text-muted-foreground font-bold">
              {toPersianDigits(activities.length)} فعالیت
            </span>
          </div>

          {loadingActivities ? (
            <div className="text-center py-6 text-xs text-muted-foreground">
              در حال بارگذاری فعالیت‌ها...
            </div>
          ) : activities.length === 0 ? (
            <Card className="p-4 text-center border-dashed border-border bg-card/40 space-y-1">
              <p className="text-xs text-muted-foreground font-bold">
                هیچ فعالیت یا تماسی برای این سرنخ ثبت نشده است.
              </p>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {activities.map((act) => {
                const meta = activityTypeMeta[act.type] || activityTypeMeta.task;
                const Icon = meta.icon;
                return (
                  <Card
                    key={act.id}
                    className={`p-3 border-border bg-card space-y-1.5 text-start ${
                      act.is_done ? "opacity-75" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className={`h-6 w-6 rounded-lg flex items-center justify-center ${meta.color}`}>
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                        <span className={`text-xs font-bold ${act.is_done ? "line-through text-muted-foreground" : "text-foreground"}`}>
                          {act.title}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        <span>{formatPersianDate(act.due_date)}</span>
                        <span>-</span>
                        <span>{formatPersianTime(act.due_date)}</span>
                      </div>
                    </div>

                    {act.note && (
                      <p className="text-[11px] text-muted-foreground bg-muted/40 p-2 rounded-lg">
                        {act.note}
                      </p>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
