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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PhoneField } from "@/components/shared/phone-field";
import { EmailField } from "@/components/shared/email-field";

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
        title: "یادداشت جدید ثبت شد",
        description: "تعامل در پرونده مشتری افزوده گردید",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در ثبت تعامل",
        description: err.detail || "مشکلی در ذخیره یادداشت رخ داد",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch(`/customers/${customer.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim() || null,
          role_title: roleTitle.trim() || null,
        }),
      });
      onUpdated();
      toast({
        title: "مشخصات مخاطب به‌روزرسانی شد",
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
    <Sheet open={true} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full max-w-xl p-0 flex flex-col h-full bg-card border-s border-border shadow-2xl font-vazirmatn text-right">
        {/* Drawer Header */}
        <SheetHeader className="p-6 border-b border-border flex flex-row items-center justify-between text-right space-y-0">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-black text-xl shadow-sm">
              {customer.name?.slice(0, 1) || "م"}
            </div>
            <div>
              <SheetTitle className="text-base font-extrabold text-foreground">
                {customer.name}
              </SheetTitle>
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
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setDeleteConfirmOpen(true)}
              className="h-11 w-11 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-destructive hover:bg-destructive/10 transition-colors"
              title="انتقال به سطل بازیافت"
              aria-label="حذف مخاطب"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="h-11 w-11 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted transition-colors"
              aria-label="بستن"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
        </SheetHeader>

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

        {/* Tabs */}
        <Tabs defaultValue="timeline" className="flex-1 flex flex-col overflow-hidden">
          <div className="px-6 pt-4 border-b border-border">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="timeline">رویدادها و تاریخچه تعاملات</TabsTrigger>
              <TabsTrigger value="edit">مشخصات و ویرایش پرونده</TabsTrigger>
            </TabsList>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <TabsContent value="timeline" className="space-y-6 m-0">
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
                    <Button
                      type="button"
                      size="sm"
                      variant={timelineType === "note" ? "default" : "outline"}
                      onClick={() => setTimelineType("note")}
                      className="h-7 px-2.5 rounded-xl text-[10px]"
                    >
                      یادداشت
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={timelineType === "call" ? "default" : "outline"}
                      onClick={() => setTimelineType("call")}
                      className="h-7 px-2.5 rounded-xl text-[10px]"
                    >
                      تماس تلفنی
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={timelineType === "sms" ? "default" : "outline"}
                      onClick={() => setTimelineType("sms")}
                      className="h-7 px-2.5 rounded-xl text-[10px]"
                    >
                      پیامک
                    </Button>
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

                <div className="space-y-3">
                  {customer.interactions && customer.interactions.length > 0 ? (
                    customer.interactions.map((event: any) => (
                      <div
                        key={event.id}
                        className="p-3.5 rounded-2xl bg-card border border-border/70 flex items-start gap-3 shadow-xs"
                      >
                        <div className="mt-0.5 h-7 w-7 rounded-xl bg-accent text-accent-foreground flex items-center justify-center flex-shrink-0">
                          {event.type === "call" && <PhoneCall className="h-3.5 w-3.5" />}
                          {event.type === "sms" && <MessageSquare className="h-3.5 w-3.5" />}
                          {event.type === "note" && <Clock className="h-3.5 w-3.5" />}
                        </div>
                        <div className="flex-1 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-foreground">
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
            </TabsContent>

            <TabsContent value="edit" className="m-0">
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground">نام و نام خانوادگی</label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} required />
                </div>

                <PhoneField
                  value={phone}
                  onChange={setPhone}
                  required
                />

                <EmailField
                  value={email}
                  onChange={setEmail}
                />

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
            </TabsContent>
          </div>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
