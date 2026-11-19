"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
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

export default function CampaignsPage() {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [channel, setChannel] = useState("sms");
  const [templateContent, setTemplateContent] = useState("");
  const [targetType, setTargetType] = useState("customers");

  // Query campaigns
  const { data: campaigns, isLoading, refetch } = useQuery({
    queryKey: ["campaigns"],
    queryFn: () => apiFetch<any[]>("/campaigns"),
  });

  // Query live preview count
  const { data: previewData } = useQuery({
    queryKey: ["campaign-preview-count", targetType],
    queryFn: () => apiFetch<any>(`/campaigns/preview-count?target_type=${targetType}`),
  });

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/campaigns", {
        method: "POST",
        body: JSON.stringify({
          title,
          channel,
          template_content: templateContent,
          target_filter: { target_type: targetType },
        }),
      });
      setCreateOpen(false);
      setTitle("");
      setTemplateContent("");
      refetch();
    } catch (err: any) {
      alert(err.detail || "خطا در ایجاد کمپین.");
    }
  };

  const handleLaunch = async (campaignId: string) => {
    if (!confirm("آیا از ارسال همگانی این کمپین به صف پردازش اطمینان دارید؟")) return;
    try {
      await apiFetch(`/campaigns/${campaignId}/launch`, {
        method: "POST",
      });
      refetch();
    } catch (err: any) {
      alert(err.detail || "خطا در ارسال کمپین.");
    }
  };

  const statusLabelMap: Record<string, { label: string; variant: "default" | "secondary" | "accent" | "success" | "warning" | "destructive" }> = {
    draft: { label: "پیش‌نویس", variant: "secondary" },
    queued: { label: "در صف ارسال", variant: "warning" },
    sending: { label: "در حال ارسال", variant: "accent" },
    completed: { label: "پایان یافته", variant: "success" },
    failed: { label: "ناموفق", variant: "destructive" },
  };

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

          <Button onClick={() => setCreateOpen(true)} className="gap-2">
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
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              ساخت اولین کمپین
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {campaigns?.map((camp: any) => {
              const meta = statusLabelMap[camp.status] || {
                label: camp.status,
                variant: "secondary",
              };

              const statusBadge: Record<string, { label: string; className: string }> = {
                draft: { label: "پیش‌نویس", className: "text-muted-foreground" },
                queued: { label: "در صف ارسال", className: "text-amber-600" },
                sending: { label: "در حال ارسال...", className: "text-primary" },
                completed: { label: `ارسال موفق (${toPersianDigits(camp.sent_count)})`, className: "text-emerald-600" },
                failed: { label: "ارسال ناموفق", className: "text-destructive" },
              };
              const badge = statusBadge[camp.status] || {
                label: camp.status,
                className: "text-muted-foreground",
              };

              return (
                <div
                  key={camp.id}
                  className="p-5 rounded-3xl border border-border bg-card space-y-4 hover:shadow-md transition-all select-none"
                >
                  <div className="flex items-start justify-between">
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

                    <Badge variant={meta.variant as any}>{meta.label}</Badge>
                  </div>

                  <p className="text-xs text-muted-foreground bg-muted/40 p-3 rounded-2xl line-clamp-3 leading-relaxed">
                    {camp.template_content}
                  </p>

                  <div className="pt-2 border-t border-border/50 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-muted-foreground text-[11px]">
                      <Users className="h-3.5 w-3.5" />
                      <span>
                        مخاطبان:{" "}
                        <strong className="text-foreground">
                          {toPersianDigits(camp.total_recipients)} نفر
                        </strong>
                      </span>
                    </div>

                    {camp.status === "draft" ? (
                      <Button
                        size="sm"
                        variant="accent"
                        onClick={() => handleLaunch(camp.id)}
                        className="gap-1.5 text-[11px] h-8"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>ارسال گروهی</span>
                      </Button>
                    ) : (
                      <span className={`text-[11px] font-bold inline-flex items-center gap-1 ${badge.className}`}>
                        {camp.status === "completed" && (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        {camp.status === "failed" && (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        )}
                        {badge.label}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Create Campaign Modal */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>تعریف کمپین پیامکی / ایمیلی جدید</DialogTitle>
            </DialogHeader>

            <form onSubmit={handleCreateCampaign} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">عنوان کمپین</label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: جشنواره پاییزه تخفیف ۳۰ درصدی"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground">کانال ارسال</label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value)}
                    className="w-full h-11 rounded-2xl border border-input bg-card px-3 text-xs font-bold text-foreground focus:outline-none"
                  >
                    <option value="sms">پیامک متنی (SMS)</option>
                    <option value="email">پست الکترونیکی (Email)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground">جامعه هدف</label>
                  <select
                    value={targetType}
                    onChange={(e) => setTargetType(e.target.value)}
                    className="w-full h-11 rounded-2xl border border-input bg-card px-3 text-xs font-bold text-foreground focus:outline-none"
                  >
                    <option value="customers">کلیه مشتریان رسمی</option>
                    <option value="leads">کلیه سرنخ‌های در جریان</option>
                  </select>
                </div>
              </div>

              {/* Live Preview Count Banner */}
              <div className="p-3 rounded-2xl bg-accent/20 border border-accent/40 text-foreground flex items-center justify-between text-xs font-bold">
                <span>تعداد دریافت‌کنندگان تخمینی:</span>
                <span className="text-sm font-black">
                  {toPersianDigits(previewData?.recipient_count || 0)} نفر
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">
                  متن پیام (Template)
                </label>
                <textarea
                  value={templateContent}
                  onChange={(e) => setTemplateContent(e.target.value)}
                  placeholder="سلام و درود، پیشنهاد ویژه جشنواره پاییزه پیوند برای شما آماده است..."
                  rows={4}
                  className="w-full rounded-2xl border border-input bg-card p-3 text-xs font-bold text-foreground focus:outline-none"
                  required
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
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
      </div>
  );
}
