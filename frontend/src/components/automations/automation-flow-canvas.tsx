"use client";

import React from "react";
import {
  Zap,
  Filter,
  Check,
  CheckCircle2,
  MessageSquare,
  Mail,
  CheckSquare,
  GitCommit,
  Layers,
  ArrowDown,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toPersianDigits } from "@/lib/formatters";

export interface AutomationRuleData {
  id?: string;
  name: string;
  event_trigger: string;
  conditions?: Record<string, any>;
  actions?: Array<Record<string, any>>;
  is_active?: boolean;
  execution_count?: number;
  author_id?: string;
  author_name?: string | null;
  created_at?: string;
}

const TRIGGER_META: Record<string, { label: string; desc: string; icon: any; color: string }> = {
  on_lead_created: {
    label: "ایجاد سرنخ جدید",
    desc: "رویداد ثبت سرنخ جدید در پایگاه لیدها",
    icon: Zap,
    color: "text-warning bg-warning/10 border-warning/20",
  },
  on_deal_created: {
    label: "ایجاد معامله جدید",
    desc: "رویداد ثبت معامله تازه در کاریز فروش",
    icon: Sparkles,
    color: "text-info bg-info/10 border-info/20",
  },
  on_deal_stage_changed: {
    label: "تغییر مرحله معامله",
    desc: "رویداد جابه‌جایی معامله میان مراحل فروش",
    icon: GitCommit,
    color: "text-secondary-foreground bg-secondary border-border",
  },
  on_customer_created: {
    label: "ثبت مشتری جدید",
    desc: "رویداد افزودن مشتری حقیقی یا حقوقی",
    icon: CheckCircle2,
    color: "text-success bg-success/10 border-success/20",
  },
  on_activity_created: {
    label: "ایجاد فعالیت جدید",
    desc: "رویداد زمان‌بندی فعالیت، تماس یا جلسه",
    icon: CheckSquare,
    color: "text-info bg-info/10 border-info/20",
  },
  on_activity_completed: {
    label: "تکمیل فعالیت",
    desc: "رویداد انجام و بسته‌شدن فعالیت توسط کارشناس",
    icon: CheckCircle2,
    color: "text-success bg-success/10 border-success/20",
  },
};

const OPERATOR_LABELS: Record<string, string> = {
  "==": "برابر با (==)",
  "!=": "مخالف با (!=)",
  ">": "بزرگتر از (>)",
  "<": "کوچکتر از (<)",
  contains: "شامل می‌شود (contains)",
};

const FIELD_LABELS: Record<string, string> = {
  source: "منبع جذب (source)",
  priority: "اولویت (priority)",
  value: "مبلغ / ارزش (value)",
  stage_id: "شناسه مرحله (stage_id)",
  status: "وضعیت (status)",
  phone: "شماره تماس (phone)",
  title: "عنوان (title)",
};

const ACTION_META: Record<string, { label: string; icon: any; color: string }> = {
  send_sms: {
    label: "ارسال خودکار پیامک",
    icon: MessageSquare,
    color: "text-success bg-success/10 border-success/20",
  },
  send_email: {
    label: "ارسال خودکار ایمیل",
    icon: Mail,
    color: "text-info bg-info/10 border-info/20",
  },
  create_task: {
    label: "ایجاد وظیفه خودکار",
    icon: CheckSquare,
    color: "text-secondary-foreground bg-secondary border-border",
  },
  change_stage: {
    label: "تغییر خودکار مرحله معامله",
    icon: GitCommit,
    color: "text-warning bg-warning/10 border-warning/20",
  },
};

function SvgConnector() {
  return (
    <div className="flex flex-col items-center justify-center my-1">
      <svg
        width="24"
        height="32"
        viewBox="0 0 24 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="text-muted-foreground/40"
      >
        <line
          x1="12"
          y1="0"
          x2="12"
          y2="22"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="4 2"
        />
        <path
          d="M6 18L12 26L18 18"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function AutomationFlowCanvas({ rule }: { rule: AutomationRuleData }) {
  const triggerInfo = TRIGGER_META[rule.event_trigger] || {
    label: rule.event_trigger,
    desc: "رویداد سیستمی سفارشی",
    icon: Zap,
    color: "text-primary bg-primary/10 border-primary/20",
  };
  const TriggerIcon = triggerInfo.icon;

  const hasCondition = Boolean(rule.conditions?.field);
  const condOp = rule.conditions?.op || "==";
  const opLabel = OPERATOR_LABELS[condOp] || condOp;
  const fieldLabel = rule.conditions?.field
    ? FIELD_LABELS[rule.conditions.field] || rule.conditions.field
    : "";

  const actions = rule.actions && rule.actions.length > 0
    ? rule.actions
    : [{ type: "send_sms" }];

  return (
    <div className="w-full rounded-3xl border border-border bg-card/60 p-4 sm:p-6 backdrop-blur-sm space-y-2 select-none font-vazirmatn">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border/50 text-xs">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-primary" />
          <span className="font-extrabold text-foreground whitespace-nowrap">بوم بصری جریان گردش‌کار</span>
        </div>
        <Badge variant="outline" className="text-[10px] font-bold whitespace-nowrap">
          RTL Native • ۳ لایه محافظت
        </Badge>
      </div>

      <div className="pt-2 flex flex-col items-stretch max-w-md mx-auto">
        {/* Node 1: Trigger */}
        <div className="relative group p-4 rounded-2xl border border-border bg-card shadow-sm hover:border-primary/50 transition-all">
          <div className="flex items-start gap-3">
            <div
              className={`h-10 w-10 shrink-0 rounded-xl flex items-center justify-center border ${triggerInfo.color}`}
            >
              <TriggerIcon className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">
                  مرحله ۱ • محرک (Trigger)
                </span>
                <Badge variant="secondary" className="text-[9px] px-1.5 py-0.5 gap-1">
                  {triggerInfo.label}
                  {triggerInfo.label !== rule.event_trigger && (
                    <span dir="ltr" className="font-mono text-[8px] opacity-60">
                      {rule.event_trigger}
                    </span>
                  )}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {triggerInfo.desc}
              </p>
            </div>
          </div>
        </div>

        {/* Connector 1 */}
        <SvgConnector />

        {/* Node 2: Conditions */}
        <div className="relative group p-4 rounded-2xl border border-border bg-card shadow-sm hover:border-primary/50 transition-all">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 shrink-0 rounded-xl flex items-center justify-center border text-warning bg-warning/10 border-warning/20">
              <Filter className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">
                  مرحله ۲ • بررسی شرط (Condition)
                </span>
                <Badge
                  variant={hasCondition ? "default" : "outline"}
                  className="text-[9px] px-1.5 py-0.5"
                >
                  {hasCondition ? "دارای شرط" : "همیشه برقرار"}
                </Badge>
              </div>

              {hasCondition ? (
                <div className="mt-2 space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5 bg-muted/40 p-2 rounded-xl border border-border/40">
                    <span className="text-[11px] text-muted-foreground">فیلد:</span>
                    <strong className="text-[11px] font-bold text-foreground">
                      {fieldLabel}
                    </strong>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-accent text-accent-foreground font-black">
                      {opLabel}
                    </span>
                    <span className="text-[11px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                      {String(rule.conditions?.value)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-success font-bold mt-1 flex items-center gap-1">
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  <span>بدون شرط اضافه (اجرای خودکار برای تمامی رخدادهای این رویداد)</span>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Connector 2 */}
        <SvgConnector />

        {/* Node 3+: Actions */}
        <div className="space-y-3">
          {actions.map((act, idx) => {
            const actType = act.type || "send_sms";
            const actMeta = ACTION_META[actType] || {
              label: actType,
              icon: Zap,
              color: "text-primary bg-primary/10 border-primary/20",
            };
            const ActionIcon = actMeta.icon;

            return (
              <div
                key={idx}
                className="relative group p-4 rounded-2xl border border-border bg-card shadow-sm hover:border-primary/50 transition-all"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`h-10 w-10 shrink-0 rounded-xl flex items-center justify-center border ${actMeta.color}`}
                  >
                    <ActionIcon className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">
                        مرحله ۳{actions.length > 1 ? `.${toPersianDigits(idx + 1)}` : ""} • عملیات (Action)
                      </span>
                      <Badge variant="outline" className="text-[9px] px-1.5 py-0.5 gap-1">
                        {actMeta.label}
                        {actMeta.label !== actType && (
                          <span dir="ltr" className="font-mono text-[8px] opacity-60">
                            {actType}
                          </span>
                        )}
                      </Badge>
                    </div>

                    {/* Parameters Preview */}
                    <div className="mt-2 text-[11px] space-y-1">
                      {actType === "send_sms" && (
                        <div className="bg-muted/40 p-2 rounded-xl border border-border/40 text-muted-foreground">
                          <span className="font-bold text-foreground">متن پیامک: </span>
                          <span>{act.message || "پیامک پیش‌فرض خوش‌آمدگویی"}</span>
                        </div>
                      )}
                      {actType === "send_email" && (
                        <div className="bg-muted/40 p-2 rounded-xl border border-border/40 space-y-0.5 text-muted-foreground">
                          {act.subject && (
                            <div>
                              <span className="font-bold text-foreground">موضوع: </span>
                              <span>{act.subject}</span>
                            </div>
                          )}
                          <div>
                            <span className="font-bold text-foreground">متن ایمیل: </span>
                            <span>{act.message || "ایمیل خودکار"}</span>
                          </div>
                        </div>
                      )}
                      {actType === "create_task" && (
                        <div className="bg-muted/40 p-2 rounded-xl border border-border/40 space-y-0.5 text-muted-foreground">
                          <div>
                            <span className="font-bold text-foreground">عنوان وظیفه: </span>
                            <span>{act.title || act.task_title || "وظیفه خودکار پیگیری"}</span>
                          </div>
                          <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                            <span>نوع: {act.activity_type || "وظیفه"}</span>
                            <span>سررسید: +{toPersianDigits(act.offset_days || act.due_days || 1)} روز</span>
                          </div>
                        </div>
                      )}
                      {actType === "change_stage" && (
                        <div className="bg-muted/40 p-2 rounded-xl border border-border/40 text-muted-foreground">
                          <span className="font-bold text-foreground">مرحله هدف: </span>
                          <span>{act.stage_id || act.target_stage_id || "مرحله بعدی در پایپ‌لاین"}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
