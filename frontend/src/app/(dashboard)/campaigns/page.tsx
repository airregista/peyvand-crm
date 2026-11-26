"use client";

import React, { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Send,
  Plus,
  MessageSquare,
  Mail,
  Users,
  Play,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Sparkles,
  Pencil,
  Copy,
  Trash2,
  FileText,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, getApiErrorMessage } from "@/lib/api";
import { API_BASE_URL } from "@/lib/constants";
import { toPersianDigits } from "@/lib/formatters";
import { campaignStatusMap } from "@/lib/label-maps";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CampaignLogSheet } from "@/components/campaigns/campaign-log-sheet";
import { AccessRestrictedView } from "@/components/shared/access-restricted-view";

export default function CampaignsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const isManagerOrAdmin =
    user?.role === "admin" || user?.role === "sales_manager";

  const [createOpen, setCreateOpen] = useState(false);
  const [launchConfirmCampaignId, setLaunchConfirmCampaignId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [channel, setChannel] = useState("sms");
  const [templateContent, setTemplateContent] = useState("");
  const [targetType, setTargetType] = useState("customers");
  const [createTitleError, setCreateTitleError] = useState<string | null>(null);
  const [createTemplateError, setCreateTemplateError] = useState<string | null>(null);
  const [createFormError, setCreateFormError] = useState<string | null>(null);

  // Draft Edit states
  const [editingCampaign, setEditingCampaign] = useState<any | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editTemplateContent, setEditTemplateContent] = useState("");
  const [editTitleError, setEditTitleError] = useState<string | null>(null);
  const [editTemplateError, setEditTemplateError] = useState<string | null>(null);
  const [editFormError, setEditFormError] = useState<string | null>(null);
  const [editSubmitting, setEditSubmitting] = useState(false);

  // Delete & Logs states
  const [campaignToDelete, setCampaignToDelete] = useState<any | null>(null);
  const [deletingCampaign, setDeletingCampaign] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [selectedCampaignForLogs, setSelectedCampaignForLogs] = useState<any | null>(null);

  // Query campaigns
  const { data: campaigns, isLoading, refetch } = useQuery({
    queryKey: ["campaigns"],
    queryFn: () => apiFetch<any[]>("/campaigns"),
    enabled: isManagerOrAdmin,
  });

  // Query live preview count — re-runs on channel or targetType change
  const { data: previewData, isFetching: previewFetching } = useQuery({
    queryKey: ["campaign-preview-count", targetType, channel],
    queryFn: () =>
      apiFetch<any>(`/campaigns/preview-count?target_type=${targetType}&channel=${channel}`),
    enabled: isManagerOrAdmin && createOpen,
  });

  const eligibleCount =
    previewData?.eligible_count ?? previewData?.recipient_count ?? 0;
  const totalTarget = previewData?.total_target ?? eligibleCount;

  // SSE Listener for real-time campaign status (T038)
  useEffect(() => {
    if (!isManagerOrAdmin) return;
    if (typeof window === "undefined" || typeof EventSource === "undefined") return;

    const sseUrl = `${API_BASE_URL}/campaigns/stream`;

    let es: EventSource | null = null;
    try {
      es = new EventSource(sseUrl, { withCredentials: true });

      es.addEventListener("campaign_status", (event: MessageEvent) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload && payload.id) {
            queryClient.setQueryData(["campaigns"], (old: any[] | undefined) => {
              if (!old) return old;
              return old.map((camp) =>
                camp.id === payload.id
                  ? {
                      ...camp,
                      status: payload.status ?? camp.status,
                      sent_count: payload.sent_count ?? camp.sent_count,
                      failed_count: payload.failed_count ?? camp.failed_count,
                      total_recipients: payload.total_recipients ?? camp.total_recipients,
                    }
                  : camp
              );
            });
          }
        } catch {
          // ignore parsing error
        }
      });
    } catch {
      // EventSource connection error fallback
    }

    return () => {
      if (es) es.close();
    };
  }, [queryClient, isManagerOrAdmin]);

  const resetCreateForm = () => {
    setTitle("");
    setChannel("sms");
    setTargetType("customers");
    setTemplateContent("");
    setCreateTitleError(null);
    setCreateTemplateError(null);
    setCreateFormError(null);
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateTitleError(null);
    setCreateTemplateError(null);
    setCreateFormError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setCreateTitleError("لطفاً عنوان کمپین را وارد نمایید.");
      return;
    }
    const trimmedTemplate = templateContent.trim();
    if (!trimmedTemplate) {
      setCreateTemplateError("لطفاً متن پیام کمپین را وارد فرمایید.");
      return;
    }

    try {
      await apiFetch("/campaigns", {
        method: "POST",
        body: JSON.stringify({
          title: trimmedTitle,
          channel,
          template_content: trimmedTemplate,
          target_filter: { target_type: targetType },
        }),
      });
      setCreateOpen(false);
      resetCreateForm();
      refetch();
      toast({
        title: "کمپین با موفقیت ایجاد شد",
        description: `کمپین «${trimmedTitle}» به صورت پیش‌نویس ذخیره گردید`,
        variant: "success",
      });
    } catch (err: any) {
      const msg = getApiErrorMessage(err, "مشکلی در ایجاد کمپین رخ داد");
      setCreateFormError(msg);
      toast({
        title: "خطا در ایجاد کمپین",
        description: msg,
        variant: "destructive",
      });
    }
  };

  const handleOpenEdit = (camp: any) => {
    setEditingCampaign(camp);
    setEditTitle(camp.title || "");
    setEditTemplateContent(camp.template_content || "");
    setEditTitleError(null);
    setEditTemplateError(null);
    setEditFormError(null);
  };

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCampaign) return;
    setEditTitleError(null);
    setEditTemplateError(null);
    setEditFormError(null);

    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      setEditTitleError("لطفاً عنوان کمپین را وارد نمایید.");
      return;
    }
    const trimmedTemplate = editTemplateContent.trim();
    if (!trimmedTemplate) {
      setEditTemplateError("لطفاً متن پیام کمپین را وارد نمایید.");
      return;
    }

    setEditSubmitting(true);
    try {
      await apiFetch(`/campaigns/${editingCampaign.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: trimmedTitle,
          template_content: trimmedTemplate,
        }),
      });
      setEditingCampaign(null);
      refetch();
      toast({
        title: "پیش‌نویس کمپین به‌روزرسانی شد",
        variant: "success",
      });
    } catch (err: any) {
      setEditFormError(getApiErrorMessage(err, "خطا در به‌روزرسانی کمپین"));
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleDuplicate = async (campaignId: string) => {
    try {
      await apiFetch(`/campaigns/${campaignId}/duplicate`, {
        method: "POST",
      });
      refetch();
      toast({
        title: "کمپین با موفقیت تکثیر شد",
        description: "نسخه کپی به عنوان پیش‌نویس جدید ایجاد گردید",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در تکثیر کمپین",
        description: getApiErrorMessage(err, "امکان تکثیر کمپین وجود ندارد"),
        variant: "destructive",
      });
    }
  };

  const handleDelete = async () => {
    if (!campaignToDelete) return;
    setDeletingCampaign(true);
    setDeleteError(null);
    try {
      await apiFetch(`/campaigns/${campaignToDelete.id}`, {
        method: "DELETE",
      });
      setCampaignToDelete(null);
      refetch();
      queryClient.invalidateQueries({ queryKey: ["trash-items"] });
      toast({
        title: "کمپین به سطل بازیافت منتقل شد",
        variant: "success",
      });
    } catch (err: any) {
      const msg = getApiErrorMessage(err, "امکان حذف کمپین وجود ندارد");
      setDeleteError(msg);
      toast({
        title: "خطا در حذف کمپین",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setDeletingCampaign(false);
    }
  };

  const handleLaunch = async (campaignId: string) => {
    try {
      await apiFetch(`/campaigns/${campaignId}/launch`, {
        method: "POST",
      });
      setLaunchConfirmCampaignId(null);
      refetch();
      toast({
        title: "کمپین به صف پردازش ارسال شد",
        description: "پیام‌ها به صورت ناهمگام توسط کارگزار Redis پردازش می‌شوند",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در ارسال کمپین",
        description: getApiErrorMessage(err, "امکان ارسال کمپین وجود ندارد"),
        variant: "destructive",
      });
    }
  };

  if (!isManagerOrAdmin) {
    return (
      <AccessRestrictedView description="دسترسی به بخش کمپین‌های پیامکی منحصراً در اختیار مدیران سیستم و فروش است." />
    );
  }

  return (
    <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-black text-foreground tracking-tight">
              کمپین‌های پیامکی و اطلاع‌رسانی
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              ارسال پیامک و ایمیل گروهی ناهمگام به بخش‌بندی‌های مخاطبان هدف با صف پردازش Redis
            </p>
          </div>

          <Button
            onClick={() => {
              resetCreateForm();
              setCreateOpen(true);
            }}
            className="gap-2"
          >
            <Plus className="h-4 w-4" />
            <span>ایجاد کمپین جدید</span>
          </Button>
        </div>

        {/* Campaign List */}
        {isLoading ? (
          <div className="text-center py-20 text-xs text-muted-foreground">
            در حال بارگذاری فهرست کمپین‌ها...
          </div>
        ) : campaigns?.length === 0 ? (
          <div className="text-center py-16 rounded-3xl border border-dashed border-border bg-card/40 space-y-3">
            <Send className="mx-auto h-10 w-10 text-muted-foreground opacity-40" />
            <p className="text-xs font-bold text-muted-foreground">
              هنوز هیچ کمپینی تعریف نشده است.
            </p>
            <Button
              size="sm"
              onClick={() => {
                resetCreateForm();
                setCreateOpen(true);
              }}
            >
              ساخت اولین کمپین
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {campaigns?.map((camp: any) => {
              const meta = campaignStatusMap[camp.status] || {
                label: camp.status,
                variant: "secondary",
              };

              const statusBadge: Record<string, { label: string; className: string }> = {
                draft: { label: "پیش‌نویس", className: "text-muted-foreground" },
                queued: { label: "در صف ارسال", className: "text-warning" },
                sending: { label: "در حال ارسال...", className: "text-primary" },
                completed: { label: `ارسال موفق (${toPersianDigits(camp.sent_count)})`, className: "text-success" },
                failed: { label: "ارسال ناموفق", className: "text-destructive" },
              };
              const badge = statusBadge[camp.status] || {
                label: camp.status,
                className: "text-muted-foreground",
              };

              return (
                <Card
                  key={camp.id}
                  className="p-5 space-y-4 hover:shadow-md transition-all select-none"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center">
                        {camp.channel === "sms" ? (
                          <MessageSquare className="h-4 w-4" />
                        ) : (
                          <Mail className="h-4 w-4" />
                        )}
                      </div>
                      <div>
                        <h3 className="text-xs font-black text-foreground">
                          {camp.title}
                        </h3>
                        <span className="text-[10px] text-muted-foreground">
                          کانال: {camp.channel === "sms" ? "پیامک متنی" : "ایمیل مارکتینگ"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {camp.status === "completed" && camp.failed_count > 0 ? (
                        <Badge variant="secondary" className="gap-1 text-[10px] bg-warning/15 text-warning border-warning/30">
                          <AlertTriangle className="h-3 w-3" />
                          <span>پایان با خطای جزئی</span>
                        </Badge>
                      ) : (
                        <Badge variant={meta.variant as any}>{meta.label}</Badge>
                      )}

                      {camp.failed_count > 0 && (
                        <Badge variant="destructive" className="gap-1 text-[10px]">
                          <span>ناموفق: {toPersianDigits(camp.failed_count)}</span>
                        </Badge>
                      )}

                      <div className="flex items-center gap-0.5 me-[-4px]">
                        {camp.status === "draft" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenEdit(camp)}
                            className="h-8 w-8 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted"
                            title="ویرایش پیش‌نویس"
                            aria-label={`ویرایش پیش‌نویس کمپین ${camp.title}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDuplicate(camp.id)}
                          className="h-8 w-8 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted"
                          title="تکثیر کمپین"
                          aria-label={`تکثیر کمپین ${camp.title}`}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        {camp.status !== "sending" && camp.status !== "queued" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setDeleteError(null);
                              setCampaignToDelete(camp);
                            }}
                            className="h-8 w-8 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            title="حذف کمپین"
                            aria-label={`حذف کمپین ${camp.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground bg-muted/40 p-3 rounded-2xl line-clamp-3 leading-relaxed">
                    {camp.template_content}
                  </p>

                  <div className="pt-2 border-t border-border/50 flex flex-col gap-2 text-xs">
                    <div className="flex items-center justify-between text-muted-foreground text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5" />
                        <span>
                          مخاطبان:{" "}
                          <strong className="text-foreground">
                            {toPersianDigits(camp.total_recipients)} نفر
                          </strong>
                        </span>
                      </div>
                      {camp.sent_count > 0 && (
                        <span className="text-success font-bold text-[11px]">
                          ارسال‌شده: {toPersianDigits(camp.sent_count)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      {camp.status === "draft" ? (
                        !camp.total_recipients || camp.total_recipients === 0 ? (
                          <div className="flex items-center justify-between gap-2 w-full">
                            <Button
                              size="sm"
                              variant="accent"
                              disabled
                              className="gap-1.5 text-[11px] h-8 rounded-xl shrink-0"
                            >
                              <Play className="h-3.5 w-3.5" />
                              <span>فاقد مخاطب هدف</span>
                            </Button>
                            <span className="text-[11px] text-muted-foreground leading-tight">
                              مخاطب فعالی با {camp.channel === "email" ? "ایمیل" : "شماره"} معتبر وجود ندارد.
                            </span>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="accent"
                            onClick={() => setLaunchConfirmCampaignId(camp.id)}
                            className="gap-1.5 text-[11px] h-8 rounded-xl w-full justify-center"
                          >
                            <Play className="h-3.5 w-3.5" />
                            <span>ارسال گروهی</span>
                          </Button>
                        )
                      ) : (
                        <>
                          <span
                            className={`text-[11px] font-bold inline-flex items-center gap-1 ${badge.className}`}
                          >
                            {camp.status === "completed" && (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            {camp.status === "failed" && (
                              <AlertTriangle className="h-3.5 w-3.5" />
                            )}
                            {badge.label}
                          </span>

                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedCampaignForLogs(camp)}
                            className="gap-1 text-[11px] h-8 rounded-xl"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>مشاهده لاگ ارسال</span>
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {/* Bulk Send Confirmation Alert Dialog */}
        <AlertDialog
          open={!!launchConfirmCampaignId}
          onOpenChange={(open) => {
            if (!open) setLaunchConfirmCampaignId(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>تایید ارسال گروهی کمپین</AlertDialogTitle>
              <AlertDialogDescription>
                آیا از ارسال همگانی این کمپین به صف پردازش ناهمگام اطمینان دارید؟ پیام‌ها بلافاصله برای تمامی مخاطبان هدف ارسال خواهند شد.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>انصراف</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (launchConfirmCampaignId) {
                    handleLaunch(launchConfirmCampaignId);
                  }
                }}
              >
                تایید و ارسال به صف
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Create Campaign Modal */}
        <Dialog
          open={createOpen}
          onOpenChange={(open) => {
            setCreateOpen(open);
            resetCreateForm();
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>تعریف کمپین پیامکی / ایمیلی جدید</DialogTitle>
            </DialogHeader>

            {createFormError && (
              <div
                role="alert"
                aria-live="polite"
                className="p-3 rounded-2xl bg-destructive/10 text-destructive text-xs font-bold"
              >
                {createFormError}
              </div>
            )}

            <form onSubmit={handleCreateCampaign} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground">
                  عنوان کمپین <span className="text-destructive">*</span>
                </Label>
                <Input
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (createTitleError) setCreateTitleError(null);
                  }}
                  placeholder="مثال: جشنواره پاییزه تخفیف ۳۰ درصدی"
                  className={createTitleError ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                {createTitleError && (
                  <p className="text-[11px] font-bold text-destructive">{createTitleError}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-foreground">کانال ارسال</Label>
                  <Select value={channel} onValueChange={setChannel}>
                    <SelectTrigger aria-label="کانال ارسال" className="h-11 rounded-2xl">
                      <SelectValue placeholder="انتخاب کانال">
                        {channel === "email" ? "پست الکترونیکی (Email)" : "پیامک متنی (SMS)"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="sms">پیامک متنی (SMS)</SelectItem>
                        <SelectItem value="email">پست الکترونیکی (Email)</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-foreground">جامعه هدف</Label>
                  <Select value={targetType} onValueChange={setTargetType}>
                    <SelectTrigger aria-label="جامعه هدف" className="h-11 rounded-2xl">
                      <SelectValue placeholder="انتخاب جامعه هدف">
                        {targetType === "leads" ? "کلیه سرنخ‌های در جریان" : "کلیه مشتریان رسمی"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="customers">کلیه مشتریان رسمی</SelectItem>
                        <SelectItem value="leads">کلیه سرنخ‌های در جریان</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Live Preview Count Banner */}
              <div className="p-3 rounded-2xl bg-accent/20 border border-accent/40 text-foreground flex items-center justify-between gap-2 text-xs font-bold">
                <span>تعداد دریافت‌کنندگان تخمینی:</span>
                <span className="text-sm font-black">
                  {previewFetching
                    ? "در حال محاسبه..."
                    : channel === "email"
                    ? `${toPersianDigits(eligibleCount)} نفر از ${toPersianDigits(totalTarget)} دارای ایمیل معتبر`
                    : `${toPersianDigits(eligibleCount)} نفر`}
                </span>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground">
                  متن پیام (Template) <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  value={templateContent}
                  onChange={(e) => {
                    setTemplateContent(e.target.value);
                    if (createTemplateError) setCreateTemplateError(null);
                  }}
                  placeholder="سلام و درود، پیشنهاد ویژه جشنواره پاییزه پیوند برای شما آماده است..."
                  rows={4}
                  className={createTemplateError ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                {createTemplateError && (
                  <p className="text-[11px] font-bold text-destructive">{createTemplateError}</p>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-border/50">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateOpen(false)}
                >
                  انصراف
                </Button>
                <Button type="submit">ذخیره به عنوان پیش‌نویس</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Edit Draft Campaign Modal */}
        <Dialog
          open={Boolean(editingCampaign)}
          onOpenChange={(open) => {
            if (!open) setEditingCampaign(null);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>ویرایش پیش‌نویس کمپین</DialogTitle>
            </DialogHeader>

            {editFormError && (
              <div
                role="alert"
                aria-live="polite"
                className="p-3 rounded-2xl bg-destructive/10 text-destructive text-xs font-bold"
              >
                {editFormError}
              </div>
            )}

            <form onSubmit={handleSaveDraft} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground">
                  عنوان کمپین <span className="text-destructive">*</span>
                </Label>
                <Input
                  value={editTitle}
                  onChange={(e) => {
                    setEditTitle(e.target.value);
                    if (editTitleError) setEditTitleError(null);
                  }}
                  placeholder="عنوان کمپین..."
                  className={editTitleError ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                {editTitleError && (
                  <p className="text-[11px] font-bold text-destructive">{editTitleError}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground">
                  متن پیام (Template) <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  value={editTemplateContent}
                  onChange={(e) => {
                    setEditTemplateContent(e.target.value);
                    if (editTemplateError) setEditTemplateError(null);
                  }}
                  rows={4}
                  className={editTemplateError ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                {editTemplateError && (
                  <p className="text-[11px] font-bold text-destructive">{editTemplateError}</p>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-border/50">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingCampaign(null)}
                  disabled={editSubmitting}
                >
                  انصراف
                </Button>
                <Button type="submit" disabled={editSubmitting}>
                  {editSubmitting ? "در حال ذخیره..." : "ذخیره تغییرات"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Delete Campaign Confirmation Alert Dialog */}
        <AlertDialog
          open={Boolean(campaignToDelete)}
          onOpenChange={(open) => {
            if (!open) {
              setCampaignToDelete(null);
              setDeleteError(null);
            }
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>حذف کمپین و انتقال به سطل بازیافت</AlertDialogTitle>
              <AlertDialogDescription>
                آیا از حذف کمپین «{campaignToDelete?.title}» اطمینان دارید؟ این کمپین به سطل بازیافت منتقل می‌شود و از بخش سطل بازیافت قابل بازیابی است.
              </AlertDialogDescription>
            </AlertDialogHeader>
            {deleteError && (
              <div
                role="alert"
                aria-live="polite"
                className="p-3 rounded-2xl bg-destructive/10 text-destructive text-xs font-bold"
              >
                {deleteError}
              </div>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel>انصراف</AlertDialogCancel>
              <AlertDialogAction
                onClick={(e) => {
                  e.preventDefault();
                  handleDelete();
                }}
                disabled={deletingCampaign}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {deletingCampaign ? "در حال حذف..." : "انتقال به سطل بازیافت"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Campaign Log Sheet */}
        {selectedCampaignForLogs && (
          <CampaignLogSheet
            campaign={selectedCampaignForLogs}
            open={Boolean(selectedCampaignForLogs)}
            onOpenChange={(open) => {
              if (!open) setSelectedCampaignForLogs(null);
            }}
          />
        )}
      </div>
  );
}
