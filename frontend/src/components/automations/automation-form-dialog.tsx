"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/lib/use-toast";
import { apiFetch, getApiErrorMessage } from "@/lib/api";
import { toAsciiDigits, toPersianDigits } from "@/lib/formatters";
import { Zap, Sparkles, Clock, ArrowLeft, ArrowRight } from "lucide-react";
import { AutomationRuleData } from "./automation-flow-canvas";

const ACTION_LABELS: Record<string, string> = {
  send_sms: "پیامک",
  send_email: "ایمیل",
  create_task: "وظیفه",
  change_stage: "مرحله",
};

const TRIGGER_LABELS: Record<string, string> = {
  on_lead_created: "ایجاد سرنخ جدید (on_lead_created)",
  on_deal_created: "ایجاد معامله جدید (on_deal_created)",
  on_deal_stage_changed: "تغییر مرحله معامله (on_deal_stage_changed)",
  on_customer_created: "ثبت مشتری جدید (on_customer_created)",
  on_activity_created: "ایجاد فعالیت جدید (on_activity_created)",
  on_activity_completed: "انجام و بستن فعالیت (on_activity_completed)",
};

const COND_FIELD_LABELS: Record<string, string> = {
  source: "منبع (source)",
  priority: "اولویت (priority)",
  value: "مبلغ (value)",
  stage_id: "مرحله (stage_id)",
  status: "وضعیت (status)",
  title: "عنوان (title)",
};

const COND_OP_LABELS: Record<string, string> = {
  "==": "برابر با (==)",
  "!=": "مخالف با (!=)",
  ">": "بزرگتر از (>)",
  "<": "کوچکتر از (<)",
  contains: "شامل می‌شود (contains)",
};

const ACTION_FULL_LABELS: Record<string, string> = {
  send_sms: "ارسال خودکار پیامک (send_sms)",
  send_email: "ارسال خودکار ایمیل (send_email)",
  create_task: "ایجاد خودکار وظیفه / کار (create_task)",
  change_stage: "تغییر خودکار مرحله معامله (change_stage)",
};

interface AutomationFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialRule?: AutomationRuleData | null;
  mode: "create" | "edit" | "duplicate";
}

export function AutomationFormDialog({
  isOpen,
  onClose,
  onSuccess,
  initialRule,
  mode,
}: AutomationFormDialogProps) {
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [trigger, setTrigger] = useState("on_lead_created");
  const [hasCondition, setHasCondition] = useState(true);
  const [condField, setCondField] = useState("source");
  const [condOp, setCondOp] = useState("==");
  const [condValue, setCondValue] = useState("وب‌سایت");
  const [actionType, setActionType] = useState("send_sms");

  // Multi-action list (T028: full sequence preserved on edit)
  const [actions, setActions] = useState<Array<Record<string, any>>>([]);
  // Active action index being edited in the form
  const [actionIndex, setActionIndex] = useState(0);

  // Action fields
  const [message, setMessage] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskActivityType, setTaskActivityType] = useState("task");
  const [taskOffsetDays, setTaskOffsetDays] = useState(1);
  const [targetStageId, setTargetStageId] = useState("");
  // Delay duration selector state (T049)
  const [delayValue, setDelayValue] = useState(0);
  const [delayUnit, setDelayUnit] = useState<"minutes" | "hours" | "days">("minutes");
  const [submitting, setSubmitting] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [condValueError, setCondValueError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Refs for cursor-position chip insertion (T027)
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const taskTitleRef = useRef<HTMLInputElement>(null);

  // Sync per-action editor state from the active slot of the actions list
  useEffect(() => {
    const act = actions[actionIndex];
    if (!act) return;
    setActionType(act.type || "send_sms");
    setMessage(act.message || "");
    setEmailSubject(act.subject || "");
    setTaskTitle(act.title || act.task_title || "");
    setTaskActivityType(act.activity_type || "task");
    setTaskOffsetDays(Number(act.offset_days || act.due_days || 1));
    setTargetStageId(act.stage_id || act.target_stage_id || "");
    // Derive delay display from stored delay_offset_seconds (T049)
    const secs = Number(act.delay_offset_seconds ?? 0);
    if (secs > 0 && secs % 86400 === 0) {
      setDelayValue(secs / 86400);
      setDelayUnit("days");
    } else if (secs > 0 && secs % 3600 === 0) {
      setDelayValue(secs / 3600);
      setDelayUnit("hours");
    } else {
      setDelayValue(secs > 0 ? Math.round(secs / 60) : 0);
      setDelayUnit("minutes");
    }
  }, [actionIndex, actions]);

  useEffect(() => {
    if (initialRule && (mode === "edit" || mode === "duplicate")) {
      const suffix = mode === "duplicate" ? " (کپی)" : "";
      setName(`${initialRule.name || ""}${suffix}`);
      setTrigger(initialRule.event_trigger || "on_lead_created");

      if (initialRule.conditions && initialRule.conditions.field) {
        setHasCondition(true);
        setCondField(initialRule.conditions.field);
        setCondOp(initialRule.conditions.op || "==");
        setCondValue(String(initialRule.conditions.value ?? ""));
      } else {
        setHasCondition(false);
        setCondField("source");
        setCondOp("==");
        setCondValue("");
      }

      // Load the FULL action sequence (T028) instead of only actions[0]
      const loaded = initialRule.actions?.length
        ? initialRule.actions
        : [{ type: "send_sms", message: "" }];
      setActions([...loaded]);
      setActionIndex(0);
    } else {
      // Default reset
      setName("");
      setTrigger("on_lead_created");
      setHasCondition(true);
      setCondField("source");
      setCondOp("==");
      setCondValue("وب‌سایت");
      setActions([{ type: "send_sms", message: "سلام {نام} عزیز، درخواست شما دریافت گردید و کارشناسان ما به زودی با شما تماس خواهند گرفت." }]);
      setActionIndex(0);
      setMessage("سلام {نام} عزیز، درخواست شما دریافت گردید و کارشناسان ما به زودی با شما تماس خواهند گرفت.");
      setEmailSubject("خوش‌آمدگویی و تایید درخواست شما");
      setTaskTitle("تماس پیگیری اولیه با {نام}");
      setTaskActivityType("task");
      setTaskOffsetDays(1);
      setTargetStageId("");
      setDelayValue(0);
      setDelayUnit("minutes");
    }
    setNameError(null);
    setCondValueError(null);
    setFormError(null);
  }, [initialRule, mode, isOpen]);

  const handleConditionFieldChange = (nextField: string) => {
    setCondField(nextField);
    setCondValue("");
    setCondValueError(null);
    if (nextField === "value" && condOp === "contains") {
      setCondOp("==");
    }
  };

  const insertVariableChip = (chip: string) => {
    // T027: درج در محل مکان‌نما به‌جای الحاق به انتهای متن
    const isTask = actionType === "create_task";
    const current = isTask ? taskTitle : message;
    const ref = isTask ? taskTitleRef : messageRef;
    const el = ref?.current;

    if (!el) {
      const fallback = `${current} ${chip}`.trim();
      if (isTask) setTaskTitle(fallback);
      else setMessage(fallback);
      return;
    }
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    const next = el.value.slice(0, start) + chip + el.value.slice(end);
    if (isTask) setTaskTitle(next);
    else setMessage(next);
    // بازگرداندن مکان‌نما بعد از چیپ درج‌شده
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + chip.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameError(null);
    setCondValueError(null);
    setFormError(null);

    if (!name.trim()) {
      setNameError("لطفاً نام قانون اتومیشن را وارد نمایید.");
      return;
    }

    let normalizedCondValue: string | number = condValue.trim();
    if (hasCondition && condField) {
      if (!normalizedCondValue) {
        setCondValueError("لطفاً مقدار شرط را وارد نمایید.");
        return;
      }
      if (condField === "value") {
        const ascii = toAsciiDigits(normalizedCondValue);
        if (!/^-?\d+(\.\d+)?$/.test(ascii)) {
          setCondValueError("مقدار فیلد مبلغ باید یک عدد معتبر باشد.");
          return;
        }
        normalizedCondValue = Number(ascii);
      }
    }

    setSubmitting(true);
    try {
      const conditions = hasCondition && condField
        ? { field: condField, op: condOp, value: normalizedCondValue }
        : {};

      // Snapshot of the active action editor into its slot
      const editedAction: Record<string, any> = { type: actionType };
      // Compute delay_offset_seconds from display values (T049)
      const unitMultiplier = delayUnit === "days" ? 86400 : delayUnit === "hours" ? 3600 : 60;
      const delaySeconds = delayValue > 0 ? delayValue * unitMultiplier : 0;
      if (delaySeconds > 0) editedAction.delay_offset_seconds = delaySeconds;
      if (actionType === "send_sms") {
        editedAction.message = message.trim();
      } else if (actionType === "send_email") {
        editedAction.subject = emailSubject.trim();
        editedAction.message = message.trim();
      } else if (actionType === "create_task") {
        editedAction.title = taskTitle.trim() || "وظیفه جدید";
        editedAction.activity_type = taskActivityType;
        editedAction.offset_days = taskOffsetDays;
      } else if (actionType === "change_stage") {
        editedAction.stage_id = targetStageId.trim();
      }

      const finalActions = actions.map((act, i) =>
        i === actionIndex ? editedAction : act
      );

      if (mode === "edit" && initialRule?.id) {
        await apiFetch(`/automations/${initialRule.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: name.trim(),
            event_trigger: trigger,
            conditions,
            actions: finalActions,
          }),
        });
        toast({
          title: "قانون اتومیشن به‌روزرسانی شد",
          description: `قانون «${name}» با موفقیت ذخیره گردید.`,
          variant: "success",
        });
      } else {
        await apiFetch("/automations", {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
            event_trigger: trigger,
            conditions,
            actions: finalActions,
            is_active: true,
          }),
        });
        toast({
          title: mode === "duplicate" ? "قانون با موفقیت تکثیر شد" : "قانون اتومیشن با موفقیت ثبت شد",
          description: `قانون «${name}» فعال گردید.`,
          variant: "success",
        });
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      const msg = getApiErrorMessage(err, "مشکلی در ذخیره قانون پیش آمد.");
      setFormError(msg);
      toast({
        title: "خطا در ذخیره قانون",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const titleText =
    mode === "edit"
      ? "ویرایش قانون اتومیشن"
      : mode === "duplicate"
      ? "کپی و تکثیر قانون اتومیشن"
      : "تعریف قانون اتومیشن جدید (Trigger-Action)";

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto font-vazirmatn">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Zap className="h-4 w-4 text-primary" />
            <span>{titleText}</span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-1">
          {formError && (
            <div
              role="alert"
              aria-live="polite"
              className="p-3 rounded-2xl bg-destructive/10 text-destructive text-xs font-bold"
            >
              {formError}
            </div>
          )}

          {/* Rule Name */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-foreground">
              نام قانون <span className="text-destructive">*</span>
            </Label>
            <Input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError(null);
              }}
              placeholder="مثال: ارسال پیامک خودکار پس از ثبت سرنخ سایت"
              className={nameError ? "border-destructive focus-visible:ring-destructive" : ""}
            />
            {nameError && (
              <p className="text-[11px] font-bold text-destructive">{nameError}</p>
            )}
          </div>

          {/* Trigger Event */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-foreground">رویداد محرک (Trigger)</Label>
            <Select value={trigger} onValueChange={setTrigger}>
              <SelectTrigger aria-label="رویداد محرک" className="h-11 rounded-xl md:h-10">
                <SelectValue placeholder="انتخاب محرک">
                  {TRIGGER_LABELS[trigger] || trigger}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="on_lead_created">ایجاد سرنخ جدید (on_lead_created)</SelectItem>
                  <SelectItem value="on_deal_created">ایجاد معامله جدید (on_deal_created)</SelectItem>
                  <SelectItem value="on_deal_stage_changed">تغییر مرحله معامله (on_deal_stage_changed)</SelectItem>
                  <SelectItem value="on_customer_created">ثبت مشتری جدید (on_customer_created)</SelectItem>
                  <SelectItem value="on_activity_created">ایجاد فعالیت جدید (on_activity_created)</SelectItem>
                  <SelectItem value="on_activity_completed">انجام و بستن فعالیت (on_activity_completed)</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          {/* Conditions Section */}
          <div className="p-3.5 rounded-2xl border border-border bg-muted/20 space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-black text-foreground">شرط اجرای قانون (Condition)</Label>
              <Button
                variant="ghost"
                size="sm"
                type="button"
                onClick={() => {
                  setHasCondition(!hasCondition);
                  setCondValueError(null);
                }}
                className="h-auto px-0 text-[11px] font-bold text-primary hover:underline"
              >
                {hasCondition ? "حذف شرط (همیشه اجرا)" : "+ افزودن شرط"}
              </Button>
            </div>

            {hasCondition ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="space-y-1">
                  <span className="text-[10px] text-muted-foreground">فیلد مورد ارزیابی</span>
                  <Select value={condField} onValueChange={handleConditionFieldChange}>
                    <SelectTrigger aria-label="فیلد مورد ارزیابی" className="h-11 text-xs rounded-lg md:h-9">
                      <SelectValue placeholder="فیلد">
                        {COND_FIELD_LABELS[condField] || condField}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="source">منبع (source)</SelectItem>
                        <SelectItem value="priority">اولویت (priority)</SelectItem>
                        <SelectItem value="value">مبلغ (value)</SelectItem>
                        <SelectItem value="stage_id">مرحله (stage_id)</SelectItem>
                        <SelectItem value="status">وضعیت (status)</SelectItem>
                        <SelectItem value="title">عنوان (title)</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] text-muted-foreground">عملگر مقایسه</span>
                  <Select value={condOp} onValueChange={setCondOp}>
                    <SelectTrigger aria-label="عملگر مقایسه" className="h-11 text-xs rounded-lg md:h-9">
                      <SelectValue placeholder="عملگر">
                        {COND_OP_LABELS[condOp] || condOp}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="==">برابر با (==)</SelectItem>
                        <SelectItem value="!=">مخالف با (!=)</SelectItem>
                        <SelectItem value=">">بزرگتر از (&gt;)</SelectItem>
                        <SelectItem value="<">کوچکتر از (&lt;)</SelectItem>
                        {condField !== "value" && (
                          <SelectItem value="contains">شامل می‌شود (contains)</SelectItem>
                        )}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] text-muted-foreground">مقدار مورد انتظار</span>
                  <Input
                    aria-label="مقدار مورد انتظار"
                    inputMode={condField === "value" ? "decimal" : "text"}
                    className={cn(
                      "h-11 text-xs rounded-lg md:h-9",
                      condValueError && "border-destructive focus-visible:ring-destructive"
                    )}
                    value={condValue}
                    onChange={(e) => {
                      setCondValue(e.target.value);
                      if (condValueError) setCondValueError(null);
                    }}
                    placeholder={
                      condField === "value"
                        ? "مثال: 50000000"
                        : condField === "priority"
                        ? "مثال: high یا urgent"
                        : condField === "stage_id"
                        ? "شناسه مرحله"
                        : "مثال: وب‌سایت"
                    }
                    required={hasCondition}
                  />
                  {condValueError && (
                    <p className="text-[10px] font-bold text-destructive">{condValueError}</p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                این قانون بدون پیش‌شرط برای تمامی رویدادها اجرا خواهد شد.
              </p>
            )}
          </div>

          {/* Action Section */}
          <div className="p-3.5 rounded-2xl border border-border bg-muted/20 space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-black text-foreground">اقدام خودکار (Action)</Label>

              {/* Multi-action sequence bar (T028) */}
              <div className="flex flex-wrap items-center gap-1.5">
                {actions.map((act, idx) => (
                  <Button
                    key={idx}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setActionIndex(idx)}
                    className={cn(
                      "h-11 px-3 md:h-7 md:px-2 rounded-lg text-[10px] font-bold",
                      idx === actionIndex
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted text-muted-foreground border-border hover:bg-accent"
                    )}
                  >
                    {toPersianDigits(idx + 1)}. {ACTION_LABELS[act.type] || act.type}
                  </Button>
                ))}
                {actions.length > 1 && (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label="جابجایی به عقب"
                      disabled={actionIndex === 0}
                      onClick={() => {
                        const next = [...actions];
                        [next[actionIndex - 1], next[actionIndex]] = [next[actionIndex], next[actionIndex - 1]];
                        setActions(next);
                        setActionIndex(actionIndex - 1);
                      }}
                      className="h-11 w-11 md:h-7 md:w-7 rounded-lg border border-border text-muted-foreground hover:bg-accent disabled:opacity-30"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label="جابجایی به جلو"
                      disabled={actionIndex === actions.length - 1}
                      onClick={() => {
                        const next = [...actions];
                        [next[actionIndex + 1], next[actionIndex]] = [next[actionIndex], next[actionIndex + 1]];
                        setActions(next);
                        setActionIndex(actionIndex + 1);
                      }}
                      className="h-11 w-11 md:h-7 md:w-7 rounded-lg border border-border text-muted-foreground hover:bg-accent disabled:opacity-30"
                    >
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </>
                )}
                {actions.length < 5 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setActions([...actions, { type: "send_sms", message: "" }]);
                      setActionIndex(actions.length);
                    }}
                    className="h-11 px-3 md:h-7 md:px-2 rounded-lg text-[10px] font-bold border border-dashed border-primary/50 text-primary hover:bg-primary/10"
                  >
                    + اقدام
                  </Button>
                )}
                {actions.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setActions(actions.filter((_, i) => i !== actionIndex));
                      setActionIndex(0);
                    }}
                    className="h-11 px-3 md:h-7 md:px-2 rounded-lg text-[10px] font-bold border border-destructive/30 text-destructive hover:bg-destructive/10"
                  >
                    حذف این اقدام
                  </Button>
                )}
              </div>

              <Select
                value={actionType}
                onValueChange={(v) => {
                  setActionType(v);
                  // تغییر نوع، پارامترهای ویرایش‌شده‌ی اسلات جاری را نیز عوض می‌کند
                  setActions((prev) =>
                    prev.map((act, i) => (i === actionIndex ? { ...act, type: v } : act))
                  );
                }}
              >
                <SelectTrigger aria-label="نوع اقدام" className="h-11 rounded-xl md:h-10">
                  <SelectValue placeholder="نوع اقدام">
                    {ACTION_FULL_LABELS[actionType] || actionType}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="send_sms">ارسال خودکار پیامک (send_sms)</SelectItem>
                    <SelectItem value="send_email">ارسال خودکار ایمیل (send_email)</SelectItem>
                    <SelectItem value="create_task">ایجاد خودکار وظیفه / کار (create_task)</SelectItem>
                    <SelectItem value="change_stage">تغییر خودکار مرحله معامله (change_stage)</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            {/* Delay Duration Selector (T049) */}
            <div className="space-y-1.5">
              <Label className="text-[11px] font-bold text-foreground flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                تأخیر در اجرای اقدام
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={0}
                  value={delayValue}
                  onChange={(e) => setDelayValue(Math.max(0, Number(e.target.value) || 0))}
                  className="h-9 w-24 text-xs rounded-lg"
                  aria-label="مقدار تأخیر"
                />
                <Select value={delayUnit} onValueChange={(v) => setDelayUnit(v as typeof delayUnit)}>
                  <SelectTrigger aria-label="واحد تأخیر" className="h-9 w-32 text-xs rounded-lg">
                    <SelectValue>
                      {delayUnit === "days" ? "روز" : delayUnit === "hours" ? "ساعت" : "دقیقه"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="minutes">دقیقه</SelectItem>
                      <SelectItem value="hours">ساعت</SelectItem>
                      <SelectItem value="days">روز</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {delayValue === 0 && (
                  <span className="text-[10px] text-muted-foreground">بدون تأخیر (اجرای فوری)</span>
                )}
              </div>
            </div>

            {/* Variable Chips Helper for Templates */}
            {(actionType === "send_sms" || actionType === "send_email" || actionType === "create_task") && (
              <div className="space-y-1">
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-warning" />
                  <span>متغیرهای پویا (برای درج در متن کلیک کنید):</span>
                </span>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {["{نام}", "{تلفن}", "{شرکت}", "{مبلغ}"].map((chip) => (
                    <Button
                      key={chip}
                      variant="ghost"
                      size="sm"
                      type="button"
                      onClick={() => insertVariableChip(chip)}
                      className="h-11 px-3 md:h-auto md:px-2 md:py-0.5 rounded-md text-[10px] font-bold bg-accent hover:bg-primary hover:text-primary-foreground text-accent-foreground border border-border"
                    >
                      {chip}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Dynamic fields based on action type */}
            {actionType === "send_sms" && (
              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold text-foreground">متن پیامک</Label>
                <Textarea
                  ref={messageRef}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="متن پیامک خوش‌آمدگویی یا اطلاع‌رسانی..."
                  rows={3}
                  className="text-xs rounded-xl"
                  required
                />
              </div>
            )}

            {actionType === "send_email" && (
              <div className="space-y-2">
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-foreground">موضوع ایمیل</Label>
                  <Input
                    className="h-11 text-xs rounded-lg md:h-9"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    placeholder="موضوع ایمیل ارسالی..."
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-foreground">متن پیام ایمیل</Label>
                  <Textarea
                    ref={messageRef}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="محتوای ایمیل خودکار..."
                    rows={3}
                    className="text-xs rounded-xl"
                    required
                  />
                </div>
              </div>
            )}

            {actionType === "create_task" && (
              <div className="space-y-2">
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-foreground">عنوان وظیفه</Label>
                  <Input
                    ref={taskTitleRef}
                    className="h-11 text-xs rounded-lg md:h-9"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder="مثال: تماس پیگیری اولیه با {نام}"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-[10px] text-muted-foreground">نوع فعالیت</span>
                    <Select value={taskActivityType} onValueChange={setTaskActivityType}>
                      <SelectTrigger aria-label="نوع فعالیت" className="h-11 text-xs rounded-lg md:h-9">
                        <SelectValue>
                          {taskActivityType === "call"
                            ? "تماس تلفنی"
                            : taskActivityType === "meeting"
                            ? "جلسه حضوری یا آنلاین"
                            : taskActivityType === "note"
                            ? "یادداشت داخلی"
                            : "وظیفه / پیگیری"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="task">وظیفه / پیگیری</SelectItem>
                        <SelectItem value="call">تماس تلفنی</SelectItem>
                        <SelectItem value="meeting">جلسه حضوری یا آنلاین</SelectItem>
                        <SelectItem value="note">یادداشت داخلی</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-muted-foreground">سررسید (چند روز بعد)</span>
                    <Input
                      type="number"
                      min={1}
                      max={30}
                      value={taskOffsetDays}
                      onChange={(e) => setTaskOffsetDays(Number(e.target.value) || 1)}
                      className="h-11 text-xs rounded-lg md:h-9"
                    />
                  </div>
                </div>
              </div>
            )}

            {actionType === "change_stage" && (
              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold text-foreground">شناسه یا مرحله مقصد (Stage ID)</Label>
                <Input
                  className="h-11 text-xs rounded-lg md:h-9"
                  value={targetStageId}
                  onChange={(e) => setTargetStageId(e.target.value)}
                  placeholder="شناسه UUID مرحله مقصد معامله"
                  required
                />
              </div>
            )}
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={submitting}
            >
              انصراف
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "در حال ذخیره..." : "ذخیره و فعال‌سازی قانون"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
