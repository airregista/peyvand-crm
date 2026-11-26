"use client";

import React, { useEffect, useState } from "react";
import {
  Zap,
  Power,
  PowerOff,
  ShieldCheck,
  User,
  Copy,
  Edit,
  Trash2,
  Activity,
  History,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import { apiFetch, getApiErrorMessage } from "@/lib/api";
import { formatJalaliDate, toPersianDigits } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { AutomationFlowCanvas, AutomationRuleData } from "./automation-flow-canvas";

interface AutomationLogItem {
  id: string;
  rule_id: string;
  entity_id?: string | null;
  action_type: string;
  status: "executed" | "cancelled" | "failed" | string;
  reason?: string | null;
  created_at: string;
}

interface AutomationLogsResponse {
  items: AutomationLogItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

const LOG_STATUS_META: Record<
  string,
  {
    label: string;
    variant: "success" | "secondary" | "destructive";
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  executed: { label: "اجرا شد", variant: "success", icon: CheckCircle2 },
  cancelled: { label: "لغو شد", variant: "secondary", icon: XCircle },
  failed: { label: "ناموفق", variant: "destructive", icon: AlertTriangle },
};

const ACTION_TYPE_LABELS: Record<string, string> = {
  send_sms: "ارسال پیامک",
  send_email: "ارسال ایمیل",
  create_task: "ایجاد وظیفه",
  change_stage: "تغییر مرحله",
};

interface AutomationDetailSheetProps {
  rule: AutomationRuleData | null;
  isOpen: boolean;
  onClose: () => void;
  onToggleActive: (rule: AutomationRuleData) => void;
  onEdit: (rule: AutomationRuleData) => void;
  onDuplicate: (rule: AutomationRuleData) => void;
  onDelete: (ruleId: string) => void;
}

export function AutomationDetailSheet({
  rule,
  isOpen,
  onClose,
  onToggleActive,
  onEdit,
  onDuplicate,
  onDelete,
}: AutomationDetailSheetProps) {
  const [logs, setLogs] = useState<AutomationLogItem[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !rule?.id) return;
    let cancelled = false;
    setLogsLoading(true);
    setLogsError(null);

    apiFetch<AutomationLogsResponse>(`/automations/${rule.id}/logs?page=1&page_size=20`)
      .then((res) => {
        if (!cancelled) {
          setLogs(res?.items ?? []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLogsError(getApiErrorMessage(err, "خطا در دریافت تاریخچه‌ی اجرا"));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLogsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, rule?.id]);

  if (!rule) return null;

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="w-full max-w-xl p-0 flex flex-col h-full bg-card border-s border-border shadow-2xl font-vazirmatn text-start"
      >
        {/* Header */}
        <SheetHeader className="p-5 sm:p-6 border-b border-border flex flex-row items-center justify-between gap-3 space-y-0 text-start">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`h-11 w-11 shrink-0 rounded-2xl flex items-center justify-center font-black text-xl shadow-sm ${
                rule.is_active
                  ? "bg-accent text-accent-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              <Zap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <SheetTitle className="text-base font-extrabold text-foreground">
                {rule.name}
              </SheetTitle>
              <div className="flex items-center gap-2 mt-1">
                <Badge
                  variant={rule.is_active ? "default" : "secondary"}
                  className="text-[10px]"
                >
                  {rule.is_active ? "فعال در سیستم" : "غیرفعال"}
                </Badge>
                <span className="text-[11px] text-muted-foreground">
                  {toPersianDigits(rule.execution_count ?? 0)} بار اجرا
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              aria-label={rule.is_active ? "غیرفعال کردن قانون" : "فعال کردن قانون"}
              onClick={() => onToggleActive(rule)}
              className={`h-11 px-3 md:h-8 md:px-2.5 rounded-xl text-xs font-bold ${
                rule.is_active
                  ? "bg-success/10 text-success border border-success/20"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {rule.is_active ? (
                <>
                  <Power className="h-3.5 w-3.5" />
                  <span>فعال</span>
                </>
              ) : (
                <>
                  <PowerOff className="h-3.5 w-3.5" />
                  <span>غیرفعال</span>
                </>
              )}
            </Button>
          </div>
        </SheetHeader>

        {/* Body content with smooth scroll */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Safety & Recursion Indicator */}
          <div className="p-4 rounded-2xl border border-success/20 bg-success/5 flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-success shrink-0 mt-0.5" />
            <div className="text-xs space-y-0.5">
              <div className="font-black text-foreground">
                محافظت ۳ لایه‌ای در برابر حلقه نامتناهی (Recursion Cap)
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                موتور هوشمند پیوند از اجرای متوالی بیش از ۳ لایه تودرتو جلوگیری می‌کند تا امنیت پایگاه داده تضمین شود.
              </p>
            </div>
          </div>

          {/* Native Visual Flow Canvas */}
          <div>
            <AutomationFlowCanvas rule={rule} />
          </div>

          {/* Metadata Inspector Card */}
          <div className="p-4 rounded-2xl border border-border bg-muted/20 space-y-3">
            <h4 className="text-xs font-black text-foreground flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              <span>مشخصات فنی و ردگیری اجرا</span>
            </h4>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-card p-2.5 rounded-xl border border-border/50">
                <span className="text-[10px] text-muted-foreground block">شناسه قانون</span>
                <span className="text-[11px] font-bold text-foreground truncate block" dir="ltr">
                  {rule.id || "ثبت‌نشده"}
                </span>
              </div>
              <div className="bg-card p-2.5 rounded-xl border border-border/50">
                <span className="text-[10px] text-muted-foreground block">تعداد فراخوانی موفق</span>
                <span className="text-[11px] font-bold text-foreground">
                  {toPersianDigits(rule.execution_count ?? 0)} مرتبه
                </span>
              </div>
              <div className="bg-card p-2.5 rounded-xl border border-border/50">
                <span className="text-[10px] text-muted-foreground block">ثبت‌کننده قانون</span>
                <span className="text-[11px] font-bold text-foreground flex items-center gap-1">
                  <User className="h-3 w-3 text-muted-foreground" />
                  <span>{rule.author_name || "نامشخص"}</span>
                </span>
              </div>
              <div className="bg-card p-2.5 rounded-xl border border-border/50">
                <span className="text-[10px] text-muted-foreground block">تاریخ ایجاد قانون</span>
                <span className="text-[11px] font-bold text-foreground">
                  {rule.created_at
                    ? new Date(rule.created_at).toLocaleDateString("fa-IR")
                    : "نامشخص"}
                </span>
              </div>
              <div className="bg-card p-2.5 rounded-xl border border-border/50">
                <span className="text-[10px] text-muted-foreground block">وضعیت فعلی</span>
                <span
                  className={`text-[11px] font-bold ${
                    rule.is_active ? "text-success" : "text-muted-foreground"
                  }`}
                >
                  {rule.is_active ? "آماده دریافت رویداد" : "متوقف‌شده"}
                </span>
              </div>
            </div>
          </div>

          {/* Execution History (FR-041) */}
          <div className="p-4 rounded-2xl border border-border bg-muted/20 space-y-3">
            <h4 className="text-xs font-black text-foreground flex items-center gap-2">
              <History className="h-4 w-4 text-primary" />
              <span>تاریخچه‌ی اجرای قانون</span>
            </h4>

            {logsLoading ? (
              <p className="text-[11px] text-muted-foreground py-3 text-center">
                در حال دریافت تاریخچه‌ی اجرا...
              </p>
            ) : logsError ? (
              <div
                role="alert"
                className="p-3 rounded-xl bg-destructive/10 text-destructive text-[11px] font-bold"
              >
                {logsError}
              </div>
            ) : logs.length === 0 ? (
              <p className="text-[11px] text-muted-foreground py-3 text-center">
                هنوز سابقه‌ای برای اجرای این قانون ثبت نشده است.
              </p>
            ) : (
              <div className="rounded-xl border border-border/60 bg-card overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-[11px]">زمان اجرا</TableHead>
                      <TableHead className="text-[11px]">اقدام</TableHead>
                      <TableHead className="text-[11px]">وضعیت</TableHead>
                      <TableHead className="text-[11px]">جزئیات / خطا</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {logs.map((log) => {
                      const statusMeta = LOG_STATUS_META[log.status] || {
                        label: log.status,
                        variant: "secondary" as const,
                        icon: Activity,
                      };
                      const StatusIcon = statusMeta.icon;

                      return (
                        <TableRow key={log.id}>
                          <TableCell className="text-[11px] text-muted-foreground whitespace-nowrap">
                            {formatJalaliDate(log.created_at, { includeTime: true }) || "-"}
                          </TableCell>
                          <TableCell className="text-[11px] font-bold">
                            {ACTION_TYPE_LABELS[log.action_type] || log.action_type}
                          </TableCell>
                          <TableCell>
                            <Badge variant={statusMeta.variant} className="gap-1 text-[10px]">
                              <StatusIcon className="h-3 w-3" />
                              <span>{statusMeta.label}</span>
                            </Badge>
                          </TableCell>
                          <TableCell className="text-[11px] text-muted-foreground max-w-[180px]">
                            {log.reason || "-"}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </div>

        {/* Footer actions */}
        <div className="p-4 sm:p-5 border-t border-border bg-card/50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button
              variant="default"
              size="sm"
              onClick={() => onEdit(rule)}
              className="h-11 px-3 md:h-8 md:px-3.5 gap-1.5"
            >
              <Edit className="h-3.5 w-3.5" />
              <span>ویرایش قانون</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onDuplicate(rule)}
              className="h-11 px-3 md:h-8 md:px-3.5 gap-1.5"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>کپی / تکثیر</span>
            </Button>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (rule.id) onDelete(rule.id);
            }}
            className="h-11 px-3 md:h-8 md:px-3.5 text-destructive hover:bg-destructive/10 gap-1.5"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>حذف قانون</span>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
