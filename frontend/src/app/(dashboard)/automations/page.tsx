"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Workflow,
  Plus,
  Zap,
  Play,
  CheckCircle2,
  Trash2,
  ShieldCheck,
  Power,
  PowerOff,
  ChevronLeft,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { toPersianDigits } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function AutomationsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const isManagerOrAdmin =
    user?.role === "admin" || user?.role === "sales_manager";

  const [createOpen, setCreateOpen] = useState(false);
  const [ruleName, setRuleName] = useState("");
  const [trigger, setTrigger] = useState("on_lead_created");
  const [condField, setCondField] = useState("source");
  const [condValue, setCondValue] = useState("وب‌سایت");
  const [actionType, setActionType] = useState("send_sms");

  const { data: rules, isLoading, refetch } = useQuery({
    queryKey: ["automations"],
    queryFn: () => apiFetch<any[]>("/automations"),
    enabled: isManagerOrAdmin,
  });

  const handleToggleRule = async (rule: any) => {
    try {
      await apiFetch(`/automations/${rule.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !rule.is_active }),
      });
      refetch();
    } catch (err: any) {
      alert(err.detail || "خطا در تغییر وضعیت قانون.");
    }
  };

  const handleDeleteRule = async (ruleId: string) => {
    if (!confirm("آیا از حذف این قانون اتومیشن اطمینان دارید؟")) return;
    try {
      await apiFetch(`/automations/${ruleId}`, { method: "DELETE" });
      refetch();
    } catch (err: any) {
      alert(err.detail || "خطا در حذف قانون.");
    }
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/automations", {
        method: "POST",
        body: JSON.stringify({
          name: ruleName,
          event_trigger: trigger,
          conditions: { field: condField, op: "==", value: condValue },
          actions: [{ type: actionType }],
          is_active: true,
        }),
      });
      setCreateOpen(false);
      setRuleName("");
      refetch();
    } catch (err: any) {
      alert(err.detail || "خطا در ایجاد قانون اتومیشن.");
    }
  };

  const triggerLabelMap: Record<string, string> = {
    "on_lead_created": "ایجاد سرنخ جدید (Lead Created)",
    "on_deal_created": "ایجاد معامله جدید (Deal Created)",
    "on_deal_stage_changed": "تغییر مرحله معامله (Stage Transition)",
    "on_customer_created": "ثبت مشتری جدید (Customer Created)",
    "on_activity_created": "ایجاد فعالیت جدید (Activity Created)",
    "on_activity_completed": "انجام فعالیت (Activity Completed)",
  };

  const actionLabelMap: Record<string, string> = {
    send_sms: "ارسال خودکار پیامک خوش‌آمدگویی",
  };

  return (
    <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-black text-foreground tracking-tight">
              اتومیشن‌ساز هوشمند و گردش‌کار خودکار
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              تعریف قوانین خودکارسازی (محرک - شرط - اقدام) با محافظت ۳ لایه‌ای در برابر حلقه نامتناهی
            </p>
          </div>

          <Button onClick={() => setCreateOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            <span>قانون اتومیشن جدید</span>
          </Button>
        </div>

        {!isManagerOrAdmin ? (
          <div className="p-8 rounded-3xl border border-border bg-card text-center space-y-2">
            <p className="text-xs font-bold text-muted-foreground">
              دسترسی به اتومیشن‌ساز در اختیار مدیران سیستم و فروش است.
            </p>
          </div>
        ) : isLoading ? (
          <div className="text-center py-20 text-xs text-muted-foreground">
            در حال بارگذاری قوانین اتومیشن...
          </div>
        ) : rules?.length === 0 ? (
          <div className="text-center py-16 rounded-3xl border border-dashed border-border bg-card/40 space-y-3">
            <Workflow className="mx-auto h-10 w-10 text-muted-foreground opacity-40" />
            <p className="text-xs font-bold text-muted-foreground">
              هنوز قانون خودکارسازی تعریف نشده است.
            </p>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              ساخت اولین قانون
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rules?.map((rule: any) => (
              <div
                key={rule.id}
                className={`p-5 rounded-3xl border bg-card space-y-4 shadow-sm transition-all select-none ${
                  rule.is_active ? "border-border" : "border-border/60 opacity-60"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`h-9 w-9 rounded-2xl flex items-center justify-center ${
                        rule.is_active
                          ? "bg-accent text-accent-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      <Zap className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-black text-foreground">
                        {rule.name}
                      </h3>
                      <span className="text-[10px] text-muted-foreground">
                        {toPersianDigits(rule.execution_count)} بار اجرا شده
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleToggleRule(rule)}
                    className={`h-7 px-2.5 rounded-xl text-[10px] font-black flex items-center gap-1 transition-colors ${
                      rule.is_active
                        ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20"
                        : "bg-muted text-muted-foreground"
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
                  </button>
                </div>

                <div className="space-y-2 text-xs bg-muted/30 p-3 rounded-2xl border border-border/50">
                  <div className="text-[11px] text-muted-foreground">
                    محرک:{" "}
                    <strong className="text-foreground">
                      {triggerLabelMap[rule.event_trigger] || rule.event_trigger}
                    </strong>
                  </div>
                  {rule.conditions?.field && (
                    <div className="text-[11px] text-muted-foreground">
                      شرط:{" "}
                      <span className="font-bold text-foreground">
                        {rule.conditions.field} == {rule.conditions.value}
                      </span>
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

                <div className="pt-2 border-t border-border/50 flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">سقف عمق: ۳ لایه</span>
                  <button
                    onClick={() => handleDeleteRule(rule.id)}
                    className="text-destructive font-bold hover:underline"
                  >
                    حذف قانون
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Create Rule Dialog */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>تعریف قانون اتومیشن (Trigger-Action)</DialogTitle>
            </DialogHeader>

            <form onSubmit={handleCreateRule} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">نام قانون</label>
                <Input
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                  placeholder="مثال: ارسال پیامک پس از ثبت سرنخ سایت"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">رویداد محرک (Trigger)</label>
                <select
                  value={trigger}
                  onChange={(e) => setTrigger(e.target.value)}
                  className="w-full h-11 rounded-2xl border border-input bg-card px-3 text-xs font-bold text-foreground focus:outline-none"
                >
                  <option value="on_lead_created">هنگام ایجاد سرنخ جدید</option>
                  <option value="on_deal_created">هنگام ایجاد معامله جدید</option>
                  <option value="on_deal_stage_changed">هنگام تغییر مرحله معامله</option>
                  <option value="on_customer_created">هنگام ثبت مشتری جدید</option>
                  <option value="on_activity_created">هنگام ایجاد فعالیت جدید</option>
                  <option value="on_activity_completed">هنگام انجام فعالیت</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground">فیلد شرط</label>
                  <select
                    value={condField}
                    onChange={(e) => setCondField(e.target.value)}
                    className="w-full h-11 rounded-2xl border border-input bg-card px-3 text-xs font-bold text-foreground focus:outline-none"
                  >
                    <option value="source">منبع جذب (source)</option>
                    <option value="priority">اولویت (priority)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground">مقدار شرط</label>
                  <Input
                    value={condValue}
                    onChange={(e) => setCondValue(e.target.value)}
                    placeholder="وب‌سایت"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">اقدام خودکار (Action)</label>
                <select
                  value={actionType}
                  onChange={(e) => setActionType(e.target.value)}
                  className="w-full h-11 rounded-2xl border border-input bg-card px-3 text-xs font-bold text-foreground focus:outline-none"
                >
                  <option value="send_sms">ارسال خودکار پیامک خوش‌آمدگویی</option>
                  <option value="send_email">ارسال خودکار ایمیل</option>
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateOpen(false)}
                >
                  انصراف
                </Button>
                <Button type="submit">ثبت و فعال‌سازی قانون</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
  );
}
