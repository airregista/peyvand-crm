"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSearchParams } from "next/navigation";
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
  X,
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
import { Card } from "@/components/ui/card";
import { PhoneField } from "@/components/shared/phone-field";
import { EmailField } from "@/components/shared/email-field";
import { statusLabelMap, priorityLabelMap } from "@/lib/label-maps";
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
import { LeadDetailSheet } from "@/components/leads/lead-detail-sheet";
import { LeadRejectDialog } from "@/components/leads/lead-reject-dialog";
import { CsvImportDialog } from "@/components/shared/csv-import-dialog";
import { LeadsMetricsBar } from "./components/leads-metrics-bar";

export default function LeadsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  // Deep-link from reporting charts per FR-010 (/leads?source=...)
  const sourceParam = searchParams.get("source") || "";

  const [statusFilter, setStatusFilter] = useState<string>("");
  const [priorityFilter, setPriorityFilter] = useState<string>("");
  const [sourceFilter, setSourceFilter] = useState<string>(sourceParam);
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
    source: sourceFilter || undefined,
  });

  // Re-apply filter when the deep-link query param changes (FR-010)
  useEffect(() => {
    setSourceFilter(sourceParam);
  }, [sourceParam]);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [convertModalOpen, setConvertModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [selectedLeadForConvert, setSelectedLeadForConvert] = useState<any>(null);
  const [selectedLeadForDetail, setSelectedLeadForDetail] = useState<any>(null);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [selectedLeadForReject, setSelectedLeadForReject] = useState<any>(null);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);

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

  const [nameError, setNameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicateCustomerAlert, setDuplicateCustomerAlert] = useState<any>(null);

  const resetLeadForm = () => {
    setLeadName("");
    setLeadPhone("");
    setLeadEmail("");
    setLeadCompany("");
    setLeadNotes("");
    setNameError(null);
    setPhoneError(null);
    setEmailError(null);
    setFormError(null);
    setDuplicateCustomerAlert(null);
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setNameError(null);
    setPhoneError(null);
    setEmailError(null);
    setDuplicateCustomerAlert(null);

    const trimmedName = leadName.trim();
    if (!trimmedName) {
      setNameError("لطفاً نام و نام خانوادگی سرنخ را وارد نمایید.");
      return;
    }

    const trimmedPhone = leadPhone.trim();
    if (!trimmedPhone) {
      setPhoneError("لطفاً شماره تلفن همراه را وارد نمایید.");
      return;
    }

    const phoneValidation = validateIranianPhone(trimmedPhone);
    if (!phoneValidation.isValid) {
      setPhoneError(phoneValidation.error || "شماره تلفن معتبر نیست");
      return;
    }

    if (leadEmail.trim()) {
      const emailValidation = validateEmail(leadEmail.trim());
      if (!emailValidation.isValid) {
        setEmailError(emailValidation.error || "ایمیل معتبر نیست");
        return;
      }
    }

    try {
      const res: any = await apiFetch("/leads", {
        method: "POST",
        body: JSON.stringify({
          full_name: trimmedName,
          phone: phoneValidation.normalized,
          email: leadEmail.trim() || null,
          company_name: leadCompany.trim() || null,
          source: leadSource,
          priority: leadPriority,
          notes: leadNotes.trim() || null,
        }),
      });

      setCreateModalOpen(false);
      resetLeadForm();
      refetch();
      queryClient.invalidateQueries({ queryKey: ["leads"] });

      const assignedAgentName =
        res?.assigned_to_name || res?.assigned_to?.full_name || user?.fullName;

      toast({
        title: "سرنخ با موفقیت ایجاد شد",
        description: assignedAgentName
          ? `سرنخ ${trimmedName} ثبت و به کارشناس ${assignedAgentName} تخصیص یافت.`
          : `سرنخ ${trimmedName} به چرخه فروش افزوده شد`,
        variant: "success",
      });
    } catch (err: any) {
      if (err.status === 409 && err.detail?.code === "PHONE_EXISTS_AS_CUSTOMER") {
        setDuplicateCustomerAlert(err.detail);
      } else {
        const errorMsg =
          typeof err.detail === "string" ? err.detail : "خطا در ثبت سرنخ.";
        // Single-channel error display in dialog banner (T037)
        setFormError(errorMsg);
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
            <Input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="جستجو در سرنخ‌ها (نام، شماره، شرکت)..."
              className="w-full h-10 rounded-2xl bg-muted/40 ps-9 pe-4 text-xs font-bold text-foreground"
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

            {/* Source filter — also fed by /leads?source=... deep-links from reporting charts (FR-010) */}
            {sourceFilter && (
              <Badge
                variant="accent"
                className="gap-1 text-[11px] font-bold cursor-pointer inline-flex items-center"
                onClick={() => {
                  setSourceFilter("");
                  setPage(1);
                }}
              >
                <span>منبع: {sourceFilter}</span>
                <X className="h-3 w-3 shrink-0" />
              </Badge>
            )}
          </div>
        </div>

        {/* In-Context Leads Metrics Bar */}
        <LeadsMetricsBar
          leads={leadsData?.items}
          totalLeadsCount={leadsData?.total}
          onStatusSelect={(status) => {
            setStatusFilter(status === statusFilter ? "" : status);
            setPage(1);
          }}
        />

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
                  <Card
                    key={lead.id}
                    onClick={() => {
                      setSelectedLeadForDetail(lead);
                      setDetailSheetOpen(true);
                    }}
                    className="p-5 space-y-4 hover:shadow-md hover:border-primary/50 transition-all select-none cursor-pointer"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-sm font-extrabold text-foreground hover:text-primary transition-colors">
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
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedLeadForConvert(lead);
                            setConvertModalOpen(true);
                          }}
                          className="gap-1.5 text-[11px]"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>تبدیل به مشتری</span>
                        </Button>
                      ) : (
                        <span className="text-[11px] text-success font-bold inline-flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          تبدیل شده به مشتری
                        </span>
                      )}

                      {lead.status !== "converted" && lead.status !== "lost" && (
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStatusChange(lead.id, "contacted");
                            }}
                            className="h-auto px-2.5 py-1 rounded-xl text-[10px] font-bold text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            تماس
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStatusChange(lead.id, "qualified");
                            }}
                            className="h-auto px-2.5 py-1 rounded-xl text-[10px] font-bold text-warning bg-warning/10 hover:bg-warning/20"
                          >
                            تایید
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedLeadForReject(lead);
                              setRejectDialogOpen(true);
                            }}
                            className="h-auto px-2 py-1 rounded-xl text-[10px] font-bold text-destructive hover:bg-destructive/10"
                          >
                            رد
                          </Button>
                        </div>
                      )}
                    </div>
                  </Card>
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
            onSuccess={(data) => {
              refetch();
              queryClient.invalidateQueries({ queryKey: ["leads"] });
              queryClient.invalidateQueries({ queryKey: ["customers"] });
              queryClient.invalidateQueries({ queryKey: ["pipeline-board"] });
              const agentName =
                data?.assigned_to_name ||
                selectedLeadForConvert?.assigned_to?.full_name ||
                user?.fullName;
              toast({
                title: "سرنخ با موفقیت تبدیل شد",
                description: agentName
                  ? `سرنخ به پرونده مشتری تبدیل شد (کارشناس مسئول: ${agentName}).`
                  : "سرنخ به پرونده مشتری تبدیل شد.",
                variant: "success",
              });
              setSelectedLeadForConvert(null);
            }}
          />
        )}

        {/* Lead Detail Sheet (T060, T062) */}
        {selectedLeadForDetail && (
          <LeadDetailSheet
            lead={selectedLeadForDetail}
            open={detailSheetOpen}
            onOpenChange={setDetailSheetOpen}
            onConvert={(lead) => {
              setSelectedLeadForConvert(lead);
              setConvertModalOpen(true);
            }}
            onReject={(lead) => {
              setSelectedLeadForReject(lead);
              setRejectDialogOpen(true);
            }}
            onStatusChange={(leadId, status) => {
              handleStatusChange(leadId, status);
            }}
            onLeadUpdated={(updated) => {
              setSelectedLeadForDetail(updated);
              refetch();
            }}
          />
        )}

        {/* Lead Reject Dialog (T061) */}
        {selectedLeadForReject && (
          <LeadRejectDialog
            lead={selectedLeadForReject}
            open={rejectDialogOpen}
            onOpenChange={setRejectDialogOpen}
            onSuccess={() => {
              refetch();
              queryClient.invalidateQueries({ queryKey: ["leads"] });
              if (selectedLeadForDetail?.id === selectedLeadForReject.id) {
                setDetailSheetOpen(false);
                setSelectedLeadForDetail(null);
              }
              setSelectedLeadForReject(null);
            }}
          />
        )}

        {/* Create Lead Modal */}
        <Dialog
          open={createModalOpen}
          onOpenChange={(open) => {
            setCreateModalOpen(open);
            if (!open) resetLeadForm();
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>ثبت سرنخ جدید (Lead)</DialogTitle>
            </DialogHeader>

            {/* Deduplication Alert Banner */}
            {duplicateCustomerAlert && (
              <div className="p-4 rounded-2xl bg-warning/10 border border-warning/30 text-warning space-y-2">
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
                      router.push("/pipeline");
                    }}
                  >
                    <span>ایجاد مستقیم معامله برای این مخاطب</span>
                  </Button>
                </div>
              </div>
            )}

            {formError && (
              <div
                role="alert"
                aria-live="polite"
                className="p-3 rounded-2xl bg-destructive/10 text-destructive text-xs font-bold"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateLead} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">
                  نام و نام خانوادگی <span className="text-destructive">*</span>
                </label>
                <Input
                  value={leadName}
                  onChange={(e) => {
                    setLeadName(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                  placeholder="مثال: مریم کریمی"
                  className={nameError ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                {nameError && (
                  <p className="text-[11px] font-bold text-destructive">{nameError}</p>
                )}
              </div>

              <PhoneField
                value={leadPhone}
                onChange={setLeadPhone}
                error={phoneError || undefined}
                required
              />

              <EmailField
                value={leadEmail}
                onChange={setLeadEmail}
                error={emailError || undefined}
              />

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
