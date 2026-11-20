"use client";

import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  UserPlus,
  Search,
  Plus,
  Phone,
  CheckCircle2,
  Clock,
  AlertTriangle,
  UserCheck,
  ArrowRight,
  Sparkles,
  Download,
  Upload,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, downloadBlob } from "@/lib/api";
import { toPersianDigits } from "@/lib/formatters";
import { LeadResponse, Paginated } from "@/lib/types";
import { useListQuery } from "@/lib/use-list-query";
import { PaginationFooter } from "@/components/shared/pagination-footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/lib/use-toast";
import { validateIranianPhone, normalizePhone, validateEmail } from "@/lib/validations";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LeadConvertDialog } from "@/components/leads/lead-convert-dialog";
import { CsvImportDialog } from "@/components/shared/csv-import-dialog";

export default function LeadsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [statusFilter, setStatusFilter] = useState<string>("");
  const [priorityFilter, setPriorityFilter] = useState<string>("");
  const {
    page,
    setPage,
    search,
    setSearch,
    data: leadsData,
    isLoading,
    refetch,
  } = useListQuery<LeadResponse>("/leads", {
    status: statusFilter || undefined,
    priority: priorityFilter || undefined,
  });

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [convertModalOpen, setConvertModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [selectedLeadForConvert, setSelectedLeadForConvert] = useState<any>(null);

  const handleExportCsv = async () => {
    try {
      await downloadBlob("/leads/export", "peyvand_leads.csv");
      toast({ title: "فایل خروجی با موفقیت دانلود شد", variant: "success" });
    } catch (err: any) {
      toast({
        title: "خطا در دانلود خروجی",
        description: err.message || "امکان دریافت فایل وجود ندارد",
        variant: "destructive",
      });
    }
  };

  // Form states
  const [leadName, setLeadName] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadCompany, setLeadCompany] = useState("");
  const [leadSource, setLeadSource] = useState("وب‌سایت");
  const [leadPriority, setLeadPriority] = useState("medium");
  const [leadNotes, setLeadNotes] = useState("");

  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicateCustomerAlert, setDuplicateCustomerAlert] = useState<any>(null);

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setDuplicateCustomerAlert(null);

    const phoneValidation = validateIranianPhone(leadPhone);
    if (!phoneValidation.isValid) {
      setPhoneError(phoneValidation.error || "شماره تلفن معتبر نیست");
      return;
    }

    if (leadEmail) {
      const emailValidation = validateEmail(leadEmail);
      if (!emailValidation.isValid) {
        setEmailError(emailValidation.error || "ایمیل معتبر نیست");
        return;
      }
    }

    try {
      await apiFetch("/leads", {
        method: "POST",
        body: JSON.stringify({
          full_name: leadName.trim(),
          phone: phoneValidation.normalized,
          email: leadEmail.trim() || null,
          company_name: leadCompany.trim() || null,
          source: leadSource,
          priority: leadPriority,
          notes: leadNotes.trim() || null,
        }),
      });

      setCreateModalOpen(false);
      setLeadName("");
      setLeadPhone("");
      setLeadEmail("");
      setLeadCompany("");
      setLeadNotes("");
      setPhoneError(null);
      setEmailError(null);
      refetch();
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      toast({
        title: "سرنخ با موفقیت ایجاد شد",
        description: `سرنخ ${leadName} به چرخه فروش افزوده شد`,
        variant: "success",
      });
    } catch (err: any) {
      if (err.status === 409 && err.detail?.code === "PHONE_EXISTS_AS_CUSTOMER") {
        setDuplicateCustomerAlert(err.detail);
      } else {
        const errorMsg =
          typeof err.detail === "string" ? err.detail : "خطا در ثبت سرنخ.";
        setFormError(errorMsg);
        toast({
          title: "خطا در ثبت سرنخ",
          description: errorMsg,
          variant: "destructive",
        });
      }
    }
  };

  const handleStatusChange = async (leadId: string, newStatus: string) => {
    try {
      await apiFetch(`/leads/${leadId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      refetch();
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      toast({
        title: "وضعیت سرنخ تغییر کرد",
        description: `وضعیت به ${statusLabelMap[newStatus]?.label || newStatus} به‌روزرسانی شد`,
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در تغییر وضعیت",
        description: err.detail || "امکان تغییر وضعیت سرنخ وجود ندارد",
        variant: "destructive",
      });
    }
  };

  const statusLabelMap: Record<string, { label: string; variant: "default" | "secondary" | "accent" | "success" | "warning" | "destructive" }> = {
    new: { label: "جدید", variant: "accent" },
    contacted: { label: "تماس اولیه", variant: "secondary" },
    qualified: { label: "واجد شرایط", variant: "warning" },
    converted: { label: "تبدیل شده", variant: "success" },
    lost: { label: "رد شده", variant: "destructive" },
  };

  const priorityLabelMap: Record<string, { label: string; color: string }> = {
    urgent: { label: "فوری", color: "text-red-600 bg-red-500/10 border-red-500/20" },
    high: { label: "بالا", color: "text-amber-600 bg-amber-500/10 border-amber-500/20" },
    medium: { label: "متوسط", color: "text-blue-600 bg-blue-500/10 border-blue-500/20" },
    low: { label: "پایین", color: "text-slate-600 bg-slate-500/10 border-slate-500/20" },
  };

  return (
    <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-black text-foreground tracking-tight">
              مدیریت سرنخ‌های فروش (Leads)
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              پیگیری فرصت‌های اولیه، تخصیص چرخشی خودکار و تبدیل هوشمند به مشتری
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(user?.role === "admin" || user?.role === "sales_manager") && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportCsv}
                  className="gap-1.5 h-9 rounded-2xl text-xs"
                >
                  <Download className="h-4 w-4" />
                  <span>خروجی CSV</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setImportModalOpen(true)}
                  className="gap-1.5 h-9 rounded-2xl text-xs"
                >
                  <Upload className="h-4 w-4" />
                  <span>ورود گروهی</span>
                </Button>
              </>
            )}
            <Button onClick={() => setCreateModalOpen(true)} className="gap-2 h-9 rounded-2xl text-xs">
              <Plus className="h-4 w-4" />
              <span>ثبت سرنخ جدید</span>
            </Button>
          </div>
        </div>

        {/* Filters Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-3xl bg-card border border-border">
          <div className="relative flex-1 min-w-[200px]">
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="جستجو در سرنخ‌ها (نام، شماره، شرکت)..."
              className="w-full h-10 rounded-2xl border border-input bg-muted/40 ps-9 pe-4 text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <Search className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
          </div>

          <div className="flex items-center gap-2">
            <Select
              value={statusFilter || "all"}
              onValueChange={(val) => {
                setStatusFilter(val === "all" ? "" : val);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="تمام وضعیت‌ها" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">تمام وضعیت‌ها</SelectItem>
                  <SelectItem value="new">جدید</SelectItem>
                  <SelectItem value="contacted">تماس اولیه</SelectItem>
                  <SelectItem value="qualified">واجد شرایط</SelectItem>
                  <SelectItem value="converted">تبدیل شده</SelectItem>
                  <SelectItem value="lost">رد شده</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              value={priorityFilter || "all"}
              onValueChange={(val) => {
                setPriorityFilter(val === "all" ? "" : val);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="تمام اولویت‌ها" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">تمام اولویت‌ها</SelectItem>
                  <SelectItem value="urgent">فوری</SelectItem>
                  <SelectItem value="high">بالا</SelectItem>
                  <SelectItem value="medium">متوسط</SelectItem>
                  <SelectItem value="low">پایین</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Leads Grid */}
        {isLoading ? (
          <div className="text-center py-16 text-xs text-muted-foreground">
            در حال دریافت فهرست سرنخ‌ها...
          </div>
        ) : leadsData?.items?.length === 0 ? (
          <div className="text-center py-16 rounded-3xl border border-dashed border-border bg-card/40 space-y-3">
            <UserPlus className="mx-auto h-10 w-10 text-muted-foreground opacity-40" />
            <p className="text-xs font-bold text-muted-foreground">
              هیچ سرنخی با این شرایط یافت نشد.
            </p>
            <Button size="sm" onClick={() => setCreateModalOpen(true)}>
              ثبت سرنخ اول
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {leadsData?.items?.map((lead) => {
                const statusMeta = statusLabelMap[lead.status] || {
                  label: lead.status,
                  variant: "secondary",
                };
                const priorityMeta = priorityLabelMap[lead.priority] || {
                  label: lead.priority,
                  color: "text-foreground",
                };

                return (
                  <div
                    key={lead.id}
                    className="p-5 rounded-3xl border border-border bg-card space-y-4 hover:shadow-md transition-all select-none"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-sm font-extrabold text-foreground">
                          {lead.full_name}
                        </h3>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {lead.company_name || "بدون شرکت"}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${priorityMeta.color}`}
                        >
                          {priorityMeta.label}
                        </span>
                        <Badge variant={statusMeta.variant as any}>
                          {statusMeta.label}
                        </Badge>
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-border/50 text-xs text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                        <span dir="ltr">{toPersianDigits(lead.phone)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span>منبع: {lead.source}</span>
                        {lead.assigned_to && (
                          <span className="font-bold text-foreground">
                            مسئول: {lead.assigned_to.full_name}
                          </span>
                        )}
                      </div>
                    </div>

                    {lead.notes && (
                      <p className="text-xs text-muted-foreground bg-muted/40 p-2.5 rounded-xl line-clamp-2">
                        {lead.notes}
                      </p>
                    )}

                    {/* Action Buttons */}
                    <div className="pt-2 flex items-center justify-between border-t border-border/50">
                      {lead.status !== "converted" ? (
                        <Button
                          size="sm"
                          variant="accent"
                          onClick={() => {
                            setSelectedLeadForConvert(lead);
                            setConvertModalOpen(true);
                          }}
                          className="gap-1.5 text-[11px]"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>تبدیل به مشتری</span>
                        </Button>
                      ) : (
                        <span className="text-[11px] text-emerald-600 font-bold inline-flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          تبدیل شده به مشتری
                        </span>
                      )}

                      {lead.status !== "converted" && (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleStatusChange(lead.id, "contacted")}
                            className="px-2.5 py-1 rounded-xl text-[10px] font-bold text-muted-foreground hover:bg-muted hover:text-foreground inline-flex items-center justify-center text-center transition-colors"
                          >
                            تماس
                          </button>
                          <button
                            onClick={() => handleStatusChange(lead.id, "qualified")}
                            className="px-2.5 py-1 rounded-xl text-[10px] font-bold text-amber-600 bg-amber-500/10 hover:bg-amber-500/20 inline-flex items-center justify-center text-center transition-colors"
                          >
                            تایید
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            {leadsData && (
              <PaginationFooter
                page={leadsData.page}
                totalPages={leadsData.total_pages}
                total={leadsData.total}
                onPageChange={setPage}
                itemLabel="سرنخ"
              />
            )}
          </div>
        )}

        {/* Lead Convert Dialog */}
        {selectedLeadForConvert && (
          <LeadConvertDialog
            lead={selectedLeadForConvert}
            open={convertModalOpen}
            onOpenChange={setConvertModalOpen}
            onSuccess={() => {
              refetch();
              setSelectedLeadForConvert(null);
            }}
          />
        )}

        {/* Create Lead Modal */}
        <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>ثبت سرنخ جدید (Lead)</DialogTitle>
            </DialogHeader>

            {/* Deduplication Alert Banner */}
            {duplicateCustomerAlert && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 space-y-2">
                <div className="flex items-center gap-2 font-bold text-xs">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>تداخل با مشتری موجود در سامانه!</span>
                </div>
                <p className="text-xs leading-relaxed">
                  {duplicateCustomerAlert.message}
                </p>
                <div className="pt-2 flex justify-end">
                  <Button
                    size="sm"
                    variant="accent"
                    onClick={() => {
                      setCreateModalOpen(false);
                      // Navigate to pipeline or open deal dialog
                      window.location.href = "/pipeline";
                    }}
                  >
                    <span>ایجاد مستقیم معامله برای این مخاطب</span>
                  </Button>
                </div>
              </div>
            )}

            {formError && (
              <div className="p-3 rounded-2xl bg-destructive/10 text-destructive text-xs font-bold">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateLead} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">
                  نام و نام خانوادگی
                </label>
                <Input
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  placeholder="مثال: مریم کریمی"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground flex items-center justify-between">
                  <span>شماره تماس (موبایل یا خط ثابت با پیش‌شماره)</span>
                  <span className="text-[10px] text-muted-foreground font-normal">۱۱ رقم</span>
                </label>
                <Input
                  type="tel"
                  dir="ltr"
                  maxLength={11}
                  value={leadPhone}
                  onChange={(e) => {
                    const clean = normalizePhone(e.target.value);
                    setLeadPhone(clean);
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
                    setLeadPhone(clean);
                    const res = validateIranianPhone(clean);
                    setPhoneError(res.isValid ? null : res.error || null);
                  }}
                  placeholder="09121234567 یا 02188888888"
                  className={phoneError ? "border-destructive focus-visible:ring-destructive" : ""}
                  required
                />
                {phoneError && (
                  <p className="text-[11px] font-bold text-destructive">{phoneError}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">
                  ایمیل (اختیاری)
                </label>
                <Input
                  type="email"
                  dir="ltr"
                  value={leadEmail}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLeadEmail(val);
                    if (val.trim()) {
                      const res = validateEmail(val);
                      setEmailError(res.isValid ? null : res.error || null);
                    } else {
                      setEmailError(null);
                    }
                  }}
                  placeholder="name@company.com"
                  className={emailError ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                {emailError && (
                  <p className="text-[11px] font-bold text-destructive">{emailError}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground">شرکت</label>
                  <Input
                    value={leadCompany}
                    onChange={(e) => setLeadCompany(e.target.value)}
                    placeholder="نام شرکت یا کسب‌وکار"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground">منبع</label>
                  <Select value={leadSource} onValueChange={setLeadSource}>
                    <SelectTrigger className="h-11 rounded-2xl">
                      <SelectValue placeholder="انتخاب منبع" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="وب‌سایت">وب‌سایت</SelectItem>
                        <SelectItem value="اینستاگرام">اینستاگرام</SelectItem>
                        <SelectItem value="نمایشگاه">نمایشگاه</SelectItem>
                        <SelectItem value="معرفی">معرفی دوستان</SelectItem>
                        <SelectItem value="تبلیغات">تبلیغات کلیکی</SelectItem>
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">اولویت</label>
                <Select value={leadPriority} onValueChange={setLeadPriority}>
                  <SelectTrigger className="h-11 rounded-2xl">
                    <SelectValue placeholder="انتخاب اولویت" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="urgent">فوری</SelectItem>
                      <SelectItem value="high">بالا</SelectItem>
                      <SelectItem value="medium">متوسط</SelectItem>
                      <SelectItem value="low">پایین</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">یادداشت</label>
                <Textarea
                  value={leadNotes}
                  onChange={(e) => setLeadNotes(e.target.value)}
                  placeholder="نکات اولیه یا درخواست کاربر..."
                  rows={2}
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateModalOpen(false)}
                >
                  انصراف
                </Button>
                <Button type="submit">ذخیره و تخصیص چرخشی</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* CSV Bulk Import Dialog */}
        <CsvImportDialog
          open={importModalOpen}
          onOpenChange={setImportModalOpen}
          title="ورود گروهی سرنخ‌ها از اکسل / CSV"
          importEndpoint="/leads/import"
          templateEndpoint="/leads/template"
          templateFilename="leads_template.csv"
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ["leads"] });
          }}
        />
      </div>
  );
}
