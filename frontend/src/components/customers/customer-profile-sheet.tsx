"use client";

import React, { useState } from "react";
import {
  X,
  Phone,
  Mail,
  Building2,
  Calendar,
  MessageSquare,
  PhoneCall,
  Clock,
  Plus,
  Save,
  Trash2,
  Tag,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { toPersianDigits } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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
import { validateIranianPhone, normalizePhone, validateEmail } from "@/lib/validations";

interface CustomerProfileProps {
  customer: any;
  onClose: () => void;
  onUpdated: () => void;
}

export function CustomerProfileSheet({
  customer,
  onClose,
  onUpdated,
}: CustomerProfileProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"timeline" | "edit">("timeline");
  const [timelineType, setTimelineType] = useState<"note" | "call" | "sms">("note");
  const [timelineTitle, setTimelineTitle] = useState("");
  const [timelineDetail, setTimelineDetail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  // Edit fields
  const [name, setName] = useState(customer.name);
  const [phone, setPhone] = useState(customer.phone);
  const [email, setEmail] = useState(customer.email || "");
  const [roleTitle, setRoleTitle] = useState(customer.role_title || "");

  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  const handleAddTimeline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!timelineTitle || !timelineDetail) return;

    setSubmitting(true);
    try {
      await apiFetch(`/customers/${customer.id}/timeline`, {
        method: "POST",
        body: JSON.stringify({
          type: timelineType,
          title: timelineTitle.trim(),
          detail: timelineDetail.trim(),
        }),
      });
      setTimelineTitle("");
      setTimelineDetail("");
      onUpdated();
      toast({
        title: "رویداد با موفقیت در پرونده ثبت شد",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در ثبت رویداد",
        description: err.detail || "مشکلی رخ داده است",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const phoneRes = validateIranianPhone(phone);
    if (!phoneRes.isValid) {
      setPhoneError(phoneRes.error || "شماره تلفن معتبر نیست");
      return;
    }

    if (email) {
      const emailRes = validateEmail(email);
      if (!emailRes.isValid) {
        setEmailError(emailRes.error || "ایمیل معتبر نیست");
        return;
      }
    }

    setSubmitting(true);
    try {
      await apiFetch(`/customers/${customer.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: name.trim(),
          phone: phoneRes.normalized,
          email: email.trim() || null,
          role_title: roleTitle.trim() || null,
        }),
      });
      onUpdated();
      toast({
        title: "مشخصات مخاطب با موفقیت به‌روزرسانی شد",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در به‌روزرسانی اطلاعات",
        description: err.detail || "مشکلی پیش آمد",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCustomer = async () => {
    try {
      await apiFetch(`/customers/${customer.id}`, {
        method: "DELETE",
      });
      setDeleteConfirmOpen(false);
      onClose();
      onUpdated();
      toast({
        title: "مخاطب به سطل بازیافت منتقل شد",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در حذف مخاطب",
        description: err.detail || "امکان حذف مخاطب وجود ندارد",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-background/80 backdrop-blur-sm animate-in fade-in-0 duration-200">
      <div
        className="w-full max-w-xl bg-card border-s border-border h-full flex flex-col shadow-2xl animate-in slide-in-from-right duration-300 font-vazirmatn"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="p-6 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-black text-xl shadow-sm">
              {customer.name?.slice(0, 1) || "م"}
            </div>
            <div>
              <h2 className="text-base font-extrabold text-foreground">
                {customer.name}
              </h2>
              <div className="flex items-center gap-2 mt-1">
                {customer.role_title && (
                  <span className="text-xs text-muted-foreground">
                    {customer.role_title}
                  </span>
                )}
                {customer.company && (
                  <Badge variant="secondary" className="gap-1">
                    <Building2 className="h-3 w-3" />
                    <span>{customer.company.name}</span>
                  </Badge>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setDeleteConfirmOpen(true)}
              className="h-9 w-9 rounded-full flex items-center justify-center text-destructive hover:bg-destructive/10 transition-colors"
              title="انتقال به سطل بازیافت"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              onClick={onClose}
              className="h-9 w-9 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Delete Confirmation Alert Dialog */}
        <AlertDialog
          open={deleteConfirmOpen}
          onOpenChange={setDeleteConfirmOpen}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>انتقال مخاطب به سطل بازیافت</AlertDialogTitle>
              <AlertDialogDescription>
                آیا از انتقال پرونده «{customer.name}» به سطل بازیافت اطمینان دارید؟ در صورت نیاز بعداً می‌توانید آن را بازیابی کنید.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>انصراف</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteCustomer}>
                انتقال به زباله‌دان
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Tab Selection */}
        <div className="px-6 pt-4 border-b border-border flex items-center gap-4">
          <button
            onClick={() => setActiveTab("timeline")}
            className={`pb-3 text-xs font-bold transition-all relative ${
              activeTab === "timeline"
                ? "text-foreground font-black after:absolute after:bottom-0 after:start-0 after:end-0 after:h-0.5 after:bg-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            رویدادها و تاریخچه تعاملات
          </button>
          <button
            onClick={() => setActiveTab("edit")}
            className={`pb-3 text-xs font-bold transition-all relative ${
              activeTab === "edit"
                ? "text-foreground font-black after:absolute after:bottom-0 after:start-0 after:end-0 after:h-0.5 after:bg-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            مشخصات و ویرایش پرونده
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === "timeline" ? (
            <div className="space-y-6">
              {/* Quick Log Form */}
              <form
                onSubmit={handleAddTimeline}
                className="p-4 rounded-2xl bg-muted/40 border border-border space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground">
                    ثبت تعامل یا یادداشت جدید
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setTimelineType("note")}
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-bold ${
                        timelineType === "note"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      یادداشت
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimelineType("call")}
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-bold ${
                        timelineType === "call"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      تماس تلفنی
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimelineType("sms")}
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-bold ${
                        timelineType === "sms"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      پیامک
                    </button>
                  </div>
                </div>

                <Input
                  value={timelineTitle}
                  onChange={(e) => setTimelineTitle(e.target.value)}
                  placeholder="عنوان تعامل (مثال: تماس جهت استعلام قیمت)"
                  required
                />
                <Textarea
                  value={timelineDetail}
                  onChange={(e) => setTimelineDetail(e.target.value)}
                  placeholder="شرح جزئیات گفتگو یا نکات مطرح شده..."
                  rows={3}
                  required
                />
                <div className="flex justify-end">
                  <Button type="submit" size="sm" disabled={submitting}>
                    <Plus className="h-3.5 w-3.5 ms-1" />
                    <span>ثبت در پرونده</span>
                  </Button>
                </div>
              </form>

              {/* Timeline Feed */}
              <div className="space-y-4">
                <h4 className="text-xs font-bold text-muted-foreground">
                  تاریخچه وقایع ({toPersianDigits(customer.interactions?.length || 0)})
                </h4>

                <div className="space-y-3 relative before:absolute before:inset-0 before:start-4 before:w-0.5 before:bg-border">
                  {customer.interactions && customer.interactions.length > 0 ? (
                    customer.interactions.map((event: any) => (
                      <div key={event.id} className="relative flex items-start gap-4 ps-2">
                        <div className="h-8 w-8 rounded-full bg-card border-2 border-border flex items-center justify-center shrink-0 z-10 text-muted-foreground">
                          {event.type === "call" ? (
                            <PhoneCall className="h-3.5 w-3.5 text-primary" />
                          ) : event.type === "sms" ? (
                            <MessageSquare className="h-3.5 w-3.5 text-accent-foreground" />
                          ) : (
                            <Clock className="h-3.5 w-3.5" />
                          )}
                        </div>
                        <div className="flex-1 p-3.5 rounded-2xl bg-card border border-border space-y-1 shadow-sm">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-extrabold text-foreground">
                              {event.title}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              {new Date(event.created_at).toLocaleDateString("fa-IR")}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {event.detail}
                          </p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8 text-xs text-muted-foreground">
                      هنوز تعاملی برای این مخاطب ثبت نشده است.
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">نام و نام خانوادگی</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} required />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground flex items-center justify-between">
                  <span>شماره تلفن همراه یا ثابت</span>
                  <span className="text-[10px] text-muted-foreground font-normal">۱۱ رقم</span>
                </label>
                <Input
                  dir="ltr"
                  maxLength={11}
                  value={phone}
                  onChange={(e) => {
                    const clean = normalizePhone(e.target.value);
                    setPhone(clean);
                    if (clean.length === 11) {
                      const res = validateIranianPhone(clean);
                      setPhoneError(res.isValid ? null : res.error || null);
                    } else if (clean.length > 0) {
                      setPhoneError("شماره باید ۱۱ رقم باشد");
                    } else {
                      setPhoneError(null);
                    }
                  }}
                  onPaste={(e) => {
                    e.preventDefault();
                    const text = e.clipboardData.getData("text");
                    const clean = normalizePhone(text);
                    setPhone(clean);
                    const res = validateIranianPhone(clean);
                    setPhoneError(res.isValid ? null : res.error || null);
                  }}
                  className={phoneError ? "border-destructive focus-visible:ring-destructive" : ""}
                  required
                />
                {phoneError && (
                  <p className="text-[11px] font-bold text-destructive">{phoneError}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">پست الکترونیکی</label>
                <Input
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEmail(val);
                    if (val.trim()) {
                      const res = validateEmail(val);
                      setEmailError(res.isValid ? null : res.error || null);
                    } else {
                      setEmailError(null);
                    }
                  }}
                  className={emailError ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                {emailError && (
                  <p className="text-[11px] font-bold text-destructive">{emailError}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">سمت سازمانی</label>
                <Input value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} />
              </div>

              <div className="pt-4 flex justify-end">
                <Button type="submit" disabled={submitting}>
                  <Save className="h-4 w-4 ms-1.5" />
                  <span>ذخیره تغییرات</span>
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
