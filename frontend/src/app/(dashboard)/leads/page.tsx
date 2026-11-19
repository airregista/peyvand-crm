"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  UserPlus,
  Search,
  Plus,
  Phone,
  Mail,
  Building2,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  ArrowRight,
  Sparkles,
  Download,
  Upload,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, downloadBlob } from "@/lib/api";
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
import { LeadConvertDialog } from "@/components/leads/lead-convert-dialog";
import { CsvImportDialog } from "@/components/shared/csv-import-dialog";

export default function LeadsPage() {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [priorityFilter, setPriorityFilter] = useState<string>("");

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [convertModalOpen, setConvertModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [selectedLeadForConvert, setSelectedLeadForConvert] = useState<any>(null);

  const handleExportCsv = async () => {
    try {
      await downloadBlob("/leads/export", "peyvand_leads.csv");
    } catch (err: any) {
      alert(err.message || "خطا در دانلود خروجی");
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

  const [formError, setFormError] = useState<string | null>(null);
  const [duplicateCustomerAlert, setDuplicateCustomerAlert] = useState<any>(null);

  // Query leads
  const { data: leadsData, isLoading, refetch } = useQuery({
    queryKey: ["leads", page, search, statusFilter, priorityFilter],
    queryFn: () => {
      let url = `/leads?page=${page}&page_size=12`;
      if (search) url += `&search=${encodeURIComponent(search)}`;
      if (statusFilter) url += `&status=${statusFilter}`;
      if (priorityFilter) url += `&priority=${priorityFilter}`;
      return apiFetch<any>(url);
    },
  });

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setDuplicateCustomerAlert(null);

    try {
      await apiFetch("/leads", {
        method: "POST",
        body: JSON.stringify({
          full_name: leadName,
          phone: leadPhone,
          email: leadEmail || null,
          company_name: leadCompany || null,
          source: leadSource,
          priority: leadPriority,
          notes: leadNotes || null,
        }),
      });

      setCreateModalOpen(false);
      setLeadName("");
      setLeadPhone("");
      setLeadEmail("");
      setLeadCompany("");
      setLeadNotes("");
      queryClient.invalidateQueries({ queryKey: ["leads"] });
    } catch (err: any) {
      if (err.status === 409 && err.detail?.code === "PHONE_EXISTS_AS_CUSTOMER") {
        setDuplicateCustomerAlert(err.detail);
      } else {
        setFormError(
          typeof err.detail === "string" ? err.detail : "خطا در ثبت سرنخ."
        );
      }
    }
  };

  const handleStatusChange = async (leadId: string, newStatus: string) => {
    try {
      await apiFetch(`/leads/${leadId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus }),
      });
      queryClient.invalidateQueries({ queryKey: ["leads"] });
    } catch (err: any) {
      alert(err.detail || "خطا در تغییر وضعیت.");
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
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-2xl border border-input bg-muted/40 px-3 text-xs font-bold text-foreground focus:outline-none"
            >
              <option value="">تمام وضعیت‌ها</option>
              <option value="new">جدید</option>
              <option value="contacted">تماس اولیه</option>
              <option value="qualified">واجد شرایط</option>
              <option value="converted">تبدیل شده</option>
              <option value="lost">رد شده</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-2xl border border-input bg-muted/40 px-3 text-xs font-bold text-foreground focus:outline-none"
            >
              <option value="">تمام اولویت‌ها</option>
              <option value="urgent">فوری</option>
              <option value="high">بالا</option>
              <option value="medium">متوسط</option>
              <option value="low">پایین</option>
            </select>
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
              {leadsData?.items?.map((lead: any) => {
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
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleStatusChange(lead.id, "contacted")}
                            className="px-2 py-1 rounded-lg text-[10px] font-bold text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            تماس
                          </button>
                          <button
                            onClick={() => handleStatusChange(lead.id, "qualified")}
                            className="px-2 py-1 rounded-lg text-[10px] font-bold text-amber-600 hover:bg-amber-500/10"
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
            {leadsData?.total_pages > 1 && (
              <div className="flex items-center justify-between pt-4 text-xs text-muted-foreground">
                <span>
                  نمایش صفحه {toPersianDigits(leadsData.page)} از{" "}
                  {toPersianDigits(leadsData.total_pages)} (مجموع{" "}
                  {toPersianDigits(leadsData.total)} سرنخ)
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={leadsData.page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    <ChevronRight className="h-4 w-4 ms-1" />
                    قبلی
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={leadsData.page >= leadsData.total_pages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    بعدی
                    <ChevronLeft className="h-4 w-4 me-1" />
                  </Button>
                </div>
              </div>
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
                <label className="text-xs font-bold text-foreground">
                  شماره تلفن همراه
                </label>
                <Input
                  type="tel"
                  dir="ltr"
                  value={leadPhone}
                  onChange={(e) => setLeadPhone(e.target.value)}
                  placeholder="09121234567"
                  required
                />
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
                  <select
                    value={leadSource}
                    onChange={(e) => setLeadSource(e.target.value)}
                    className="w-full h-11 rounded-2xl border border-input bg-muted/40 px-3 text-xs font-bold text-foreground focus:outline-none"
                  >
                    <option value="وب‌سایت">وب‌سایت</option>
                    <option value="اینستاگرام">اینستاگرام</option>
                    <option value="نمایشگاه">نمایشگاه</option>
                    <option value="معرفی">معرفی دوستان</option>
                    <option value="تبلیغات">تبلیغات کلیکی</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">اولویت</label>
                <select
                  value={leadPriority}
                  onChange={(e) => setLeadPriority(e.target.value)}
                  className="w-full h-11 rounded-2xl border border-input bg-muted/40 px-3 text-xs font-bold text-foreground focus:outline-none"
                >
                  <option value="urgent">فوری</option>
                  <option value="high">بالا</option>
                  <option value="medium">متوسط</option>
                  <option value="low">پایین</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">یادداشت</label>
                <textarea
                  value={leadNotes}
                  onChange={(e) => setLeadNotes(e.target.value)}
                  placeholder="نکات اولیه یا درخواست کاربر..."
                  rows={2}
                  className="w-full rounded-2xl border border-input bg-muted/40 p-3 text-xs font-bold text-foreground focus:outline-none"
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
