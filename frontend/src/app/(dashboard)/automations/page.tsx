"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Workflow,
  Plus,
  Zap,
  Play,
  Check,
  CheckCircle2,
  Trash2,
  ShieldCheck,
  Power,
  PowerOff,
  ChevronLeft,
  Eye,
  Edit,
  Copy,
  Layers,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, getApiErrorMessage } from "@/lib/api";
import { toPersianDigits } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { useToast } from "@/lib/use-toast";
import { AutomationDetailSheet } from "@/components/automations/automation-detail-sheet";
import { AutomationFormDialog } from "@/components/automations/automation-form-dialog";
import { AutomationRuleData } from "@/components/automations/automation-flow-canvas";
import { AccessRestrictedView } from "@/components/shared/access-restricted-view";

export default function AutomationsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const isManagerOrAdmin =
    user?.role === "admin" || user?.role === "sales_manager";

  // Detail Drawer State
  const [selectedRule, setSelectedRule] = useState<AutomationRuleData | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Form Dialog State (Create / Edit / Duplicate)
  const [formDialog, setFormDialog] = useState<{
    isOpen: boolean;
    mode: "create" | "edit" | "duplicate";
    rule: AutomationRuleData | null;
  }>({
    isOpen: false,
    mode: "create",
    rule: null,
  });

  // Delete Alert Dialog State
  const [deleteConfirmRuleId, setDeleteConfirmRuleId] = useState<string | null>(null);

  const { data: rules, isLoading, refetch } = useQuery({
    queryKey: ["automations"],
    queryFn: () => apiFetch<AutomationRuleData[]>("/automations"),
    enabled: isManagerOrAdmin,
  });

  const handleToggleRule = async (rule: AutomationRuleData) => {
    if (!rule.id) return;
    try {
      const nextActive = !rule.is_active;
      await apiFetch(`/automations/${rule.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: nextActive }),
      });
      refetch();
      if (selectedRule && selectedRule.id === rule.id) {
        setSelectedRule({ ...selectedRule, is_active: nextActive });
      }
      toast({
        title: nextActive ? "قانون فعال شد" : "قانون غیرفعال شد",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در تغییر وضعیت قانون",
        description: getApiErrorMessage(err, "مشکلی پیش آمد"),
        variant: "destructive",
      });
    }
  };

  const handleDeleteRule = async (ruleId: string) => {
    try {
      await apiFetch(`/automations/${ruleId}`, { method: "DELETE" });
      setDeleteConfirmRuleId(null);
      if (selectedRule && selectedRule.id === ruleId) {
        setDetailOpen(false);
        setSelectedRule(null);
      }
      refetch();
      toast({
        title: "قانون اتومیشن حذف شد",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در حذف قانون",
        description: getApiErrorMessage(err, "مشکلی در حذف رخ داد"),
        variant: "destructive",
      });
    }
  };

  const handleOpenDetail = (rule: AutomationRuleData) => {
    setSelectedRule(rule);
    setDetailOpen(true);
  };

  const handleOpenCreate = () => {
    setFormDialog({
      isOpen: true,
      mode: "create",
      rule: null,
    });
  };

  const handleOpenEdit = (rule: AutomationRuleData) => {
    setFormDialog({
      isOpen: true,
      mode: "edit",
      rule,
    });
  };

  const handleOpenDuplicate = (rule: AutomationRuleData) => {
    setFormDialog({
      isOpen: true,
      mode: "duplicate",
      rule,
    });
  };

  const triggerLabelMap: Record<string, string> = {
    on_lead_created: "ایجاد سرنخ جدید (Lead Created)",
    on_deal_created: "ایجاد معامله جدید (Deal Created)",
    on_deal_stage_changed: "تغییر مرحله معامله (Stage Transition)",
    on_customer_created: "ثبت مشتری جدید (Customer Created)",
    on_activity_created: "ایجاد فعالیت جدید (Activity Created)",
    on_activity_completed: "انجام فعالیت (Activity Completed)",
  };

  const actionLabelMap: Record<string, string> = {
    send_sms: "ارسال خودکار پیامک",
    send_email: "ارسال خودکار ایمیل",
    create_task: "ایجاد خودکار وظیفه",
    change_stage: "تغییر مرحله معامله",
  };

  const operatorLabelMap: Record<string, string> = {
    "==": "==",
    "!=": "!=",
    ">": ">",
    "<": "<",
    contains: "شامل",
  };

  if (!isManagerOrAdmin) {
    return (
      <AccessRestrictedView description="دسترسی به بخش اتومیشن‌ساز منحصراً در اختیار مدیران سیستم و فروش است." />
    );
  }

  return (
    <div className="space-y-6 font-vazirmatn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-foreground tracking-tight flex items-center gap-2">
            <Workflow className="h-6 w-6 text-primary" />
            <span>اتومیشن‌ساز هوشمند و گردش‌کار خودکار</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            تعریف قوانین خودکارسازی (محرک - شرط - اقدام) با بوم بصری گره‌ای و محافظت ۳ لایه‌ای در برابر حلقه نامتناهی
          </p>
        </div>

        <Button onClick={handleOpenCreate} className="gap-2">
          <Plus className="h-4 w-4" />
          <span>قانون اتومیشن جدید</span>
        </Button>
      </div>

      {isLoading ? (
        <div className="text-center py-20 text-xs text-muted-foreground">
          در حال بارگذاری قوانین اتومیشن...
        </div>
      ) : rules?.length === 0 ? (
        <div className="text-center py-16 rounded-3xl border border-dashed border-border bg-card/40 space-y-3">
          <Workflow className="mx-auto h-10 w-10 text-muted-foreground opacity-40" />
          <p className="text-xs font-bold text-muted-foreground">
            هنوز قانون خودکارسازی تعریف نشده است.
          </p>
          <Button size="sm" onClick={handleOpenCreate} className="h-11 md:h-auto">
            ساخت اولین قانون
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rules?.map((rule) => (
            <Card
              key={rule.id}
              className={`p-5 space-y-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between ${
                rule.is_active ? "border-border" : "border-border/60 opacity-60"
              }`}
            >
              <div className="space-y-4">
                {/* Top Row: Icon, Title, Status */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`h-9 w-9 shrink-0 rounded-2xl flex items-center justify-center ${
                        rule.is_active
                          ? "bg-accent text-accent-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      <Zap className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <h3
                        onClick={() => handleOpenDetail(rule)}
                        className="text-xs font-black text-foreground cursor-pointer hover:text-primary transition-colors"
                      >
                        {rule.name}
                      </h3>
                      <span className="text-[10px] text-muted-foreground">
                        {toPersianDigits(rule.execution_count ?? 0)} بار اجرا شده
                      </span>
                    </div>
                  </div>

                  <Button
                    size="sm"
                    variant={rule.is_active ? "outline" : "secondary"}
                    onClick={() => handleToggleRule(rule)}
                    className={`h-11 px-3 md:h-7 md:px-2.5 shrink-0 rounded-xl text-[10px] font-black flex items-center gap-1 transition-colors ${
                      rule.is_active
                        ? "text-success border-success/20 hover:bg-success/10"
                        : "text-muted-foreground"
                    }`}
                  >
                    {rule.is_active ? (
                      <>
                        <Power className="h-3 w-3" />
                        فعال
                      </>
                    ) : (
                      <>
                        <PowerOff className="h-3 w-3" />
                        غیرفعال
                      </>
                    )}
                  </Button>
                </div>

                {/* Middleware summary block */}
                <div
                  onClick={() => handleOpenDetail(rule)}
                  className="space-y-2 text-xs bg-muted/30 p-3.5 rounded-2xl border border-border/50 cursor-pointer hover:border-primary/40 transition-colors"
                >
                  <div className="text-[11px] text-muted-foreground">
                    محرک:{" "}
                    <strong className="text-foreground">
                      {triggerLabelMap[rule.event_trigger] || rule.event_trigger}
                    </strong>
                  </div>
                  {rule.conditions?.field ? (
                    <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <span>شرط:</span>
                      <span className="font-bold text-foreground">
                        {rule.conditions.field} {operatorLabelMap[rule.conditions.op] || rule.conditions.op || "=="} {String(rule.conditions.value)}
                      </span>
                    </div>
                  ) : (
                    <div className="text-[10px] text-success font-bold flex items-center gap-1">
                      <Check className="h-3 w-3 shrink-0" />
                      <span>اجرای سراسری (بدون شرط اضافی)</span>
                    </div>
                  )}
                  <div className="text-[11px] text-muted-foreground">
                    اقدام:{" "}
                    <strong className="text-foreground">
                      {actionLabelMap[rule.actions?.[0]?.type] ||
                        rule.actions?.[0]?.type ||
                        "عملیات خودکار"}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Bottom Actions Row */}
              <div className="pt-3 border-t border-border/50 flex items-center justify-between text-[11px]">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleOpenDetail(rule)}
                  className="h-11 px-3 md:h-8 md:px-2 text-primary font-bold hover:underline flex items-center gap-1 text-[11px]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>مشاهده جزئیات</span>
                </Button>

                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleOpenEdit(rule)}
                    className="h-11 w-11 md:h-8 md:w-8 md:min-h-[36px] md:min-w-[36px] text-muted-foreground hover:text-foreground"
                    title="ویرایش قانون"
                    aria-label={`ویرایش قانون ${rule.name}`}
                  >
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleOpenDuplicate(rule)}
                    className="h-11 w-11 md:h-8 md:w-8 md:min-h-[36px] md:min-w-[36px] text-muted-foreground hover:text-foreground"
                    title="کپی / تکثیر قانون"
                    aria-label={`تکثیر قانون ${rule.name}`}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      if (rule.id) setDeleteConfirmRuleId(rule.id);
                    }}
                    className="h-11 w-11 md:h-8 md:w-8 md:min-h-[36px] md:min-w-[36px] text-destructive hover:bg-destructive/10"
                    title="حذف قانون"
                    aria-label={`حذف قانون ${rule.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Delete Confirmation Alert Dialog */}
      <AlertDialog
        open={!!deleteConfirmRuleId}
        onOpenChange={(open) => {
          if (!open) setDeleteConfirmRuleId(null);
        }}
      >
        <AlertDialogContent className="font-vazirmatn">
          <AlertDialogHeader>
            <AlertDialogTitle>حذف قانون اتومیشن</AlertDialogTitle>
            <AlertDialogDescription>
              آیا از حذف این قانون خودکارسازی اطمینان دارید؟ با حذف آن، رویدادهای مربوطه دیگر به صورت خودکار پردازش نخواهند شد.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>انصراف</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteConfirmRuleId) {
                  handleDeleteRule(deleteConfirmRuleId);
                }
              }}
            >
              حذف قطعی
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Detail Sliding Sheet */}
      <AutomationDetailSheet
        rule={selectedRule}
        isOpen={detailOpen}
        onClose={() => {
          setDetailOpen(false);
          setSelectedRule(null);
        }}
        onToggleActive={handleToggleRule}
        onEdit={(rule) => {
          setDetailOpen(false);
          handleOpenEdit(rule);
        }}
        onDuplicate={(rule) => {
          setDetailOpen(false);
          handleOpenDuplicate(rule);
        }}
        onDelete={(ruleId) => {
          setDeleteConfirmRuleId(ruleId);
        }}
      />

      {/* Create / Edit / Duplicate Dialog */}
      <AutomationFormDialog
        isOpen={formDialog.isOpen}
        mode={formDialog.mode}
        initialRule={formDialog.rule}
        onClose={() =>
          setFormDialog({ isOpen: false, mode: "create", rule: null })
        }
        onSuccess={() => {
          refetch();
        }}
      />
    </div>
  );
}
