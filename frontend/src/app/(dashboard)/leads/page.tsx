"use client";

import React, { useState, useEffect, useRef } from "react";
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
  AlertCircle,
  UserCheck,
  ArrowRight,
  Sparkles,
  Download,
  Upload,
  X,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, downloadBlob, getApiErrorMessage } from "@/lib/api";
import { toPersianDigits } from "@/lib/formatters";
import { LeadResponse, Paginated } from "@/lib/types";
import { useListQuery } from "@/lib/use-list-query";
import { PaginationFooter } from "@/components/shared/pagination-footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PhoneField } from "@/components/shared/phone-field";
import { EmailField } from "@/components/shared/email-field";
import { statusLabelMap, priorityLabelMap } from "@/lib/label-maps";
import { useToast } from "@/lib/use-toast";
import { validateIranianPhone, normalizePhone, validateEmail } from "@/lib/validations";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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

const LEADS_SOURCE_STORAGE_KEY = "peyvand_leads_source_filter";
const LEAD_SOURCE_OPTIONS = [
  "وب‌سایت",
  "اینستاگرام",
  "نمایشگاه",
  "معرفی",
  "تبلیغات",
  "ورود با فایل CSV",
];
const LARGE_CSV_ROW_THRESHOLD = 5000;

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
  const [sourceFilter, setSourceFilter] = useState<string>(() => {
    if (sourceParam) return sourceParam;
    if (typeof window !== "undefined") {
      return window.sessionStorage.getItem(LEADS_SOURCE_STORAGE_KEY) || "";
    }
    return "";
  });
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

  // Sync deep-link query param changes and session persistence (FR-044)
  const prevSourceParamRef = useRef(sourceParam);
  useEffect(() => {
    if (sourceParam && typeof window !== "undefined") {
      window.sessionStorage.setItem(LEADS_SOURCE_STORAGE_KEY, sourceParam);
    }
    if (prevSourceParamRef.current !== sourceParam) {
      prevSourceParamRef.current = sourceParam;
      setSourceFilter(sourceParam);
      if (typeof window !== "undefined") {
        if (sourceParam) {
          window.sessionStorage.setItem(LEADS_SOURCE_STORAGE_KEY, sourceParam);
        } else {
          window.sessionStorage.removeItem(LEADS_SOURCE_STORAGE_KEY);
        }
      }
    }
  }, [sourceParam]);

  const updateSourceFilter = (nextSource: string) => {
    setSourceFilter(nextSource);
    setPage(1);
    if (typeof window !== "undefined") {
      if (nextSource) {
        window.sessionStorage.setItem(LEADS_SOURCE_STORAGE_KEY, nextSource);
      } else {
        window.sessionStorage.removeItem(LEADS_SOURCE_STORAGE_KEY);
      }
    }
    const params = new URLSearchParams(searchParams.toString());
    if (nextSource) params.set("source", nextSource);
    else params.delete("source");
    const qs = params.toString();
    router.replace(qs ? `/leads?${qs}` : "/leads");
  };

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [convertModalOpen, setConvertModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [csvWarningOpen, setCsvWarningOpen] = useState(false);
  const [selectedLeadForConvert, setSelectedLeadForConvert] = useState<any>(null);
  const [selectedLeadForDetail, setSelectedLeadForDetail] = useState<any>(null);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);
  const [selectedLeadForReject, setSelectedLeadForReject] = useState<any>(null);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);

  // Pre-action confirmation for quick status buttons (FR-025)
  const [pendingStatusAction, setPendingStatusAction] = useState<{
    lead: any;
    status: "contacted" | "qualified";
  } | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Soft-delete lead state (FR-039)
  const [leadToDelete, setLeadToDelete] = useState<any>(null);
  const [deleteLeadError, setDeleteLeadError] = useState<string | null>(null);
  const [deletingLead, setDeletingLead] = useState(false);

  const isManagerOrAdmin = user?.role === "admin" || user?.role === "sales_manager";

  const hasDeletePermission = (lead: any): boolean => {
    if (!lead) return false;
    if (isManagerOrAdmin) return true;
    return user?.role === "sales_agent" && lead.assigned_to_id === user?.id;
  };

  const executeCsvDownload = async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (statusFilter) params.set("status", statusFilter);
      if (priorityFilter) params.set("priority", priorityFilter);
      if (sourceFilter) params.set("source", sourceFilter);
      const qs = params.toString();
      await downloadBlob(`/leads/export${qs ? `?${qs}` : ""}`, "peyvand_leads.csv");
      toast({ title: "فایل خروجی با موفقیت دانلود شد", variant: "success" });
    } catch (err: any) {
      toast({
        title: "خطا در دانلود خروجی",
        description: getApiErrorMessage(err, "امکان دریافت فایل وجود ندارد"),
        variant: "destructive",
      });
    }
  };

  const handleExportCsv = async () => {
    const totalRows = leadsData?.total ?? 0;
    if (totalRows > LARGE_CSV_ROW_THRESHOLD) {
      setCsvWarningOpen(true);
      return;
    }
    await executeCsvDownload();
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
        const errorMsg = getApiErrorMessage(err, "خطا در ثبت سرنخ.");
        // Single-channel error display in dialog banner (T037)
        setFormError(errorMsg);
      }
    }
  };

  const handleStatusChange = async (leadId: string, newStatus: string) => {
    setUpdatingStatus(true);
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
        description: getApiErrorMessage(err, "امکان تغییر وضعیت سرنخ وجود ندارد"),
        variant: "destructive",
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDeleteLead = async () => {
    if (!leadToDelete) return;
    setDeleteLeadError(null);
    setDeletingLead(true);
    try {
      await apiFetch(`/leads/${leadToDelete.id}`, {
        method: "DELETE",
      });
      toast({
        title: "سرنخ به سطل بازیافت منتقل شد",
        description: `سرنخ «${leadToDelete.full_name}» حذف و به سطل بازیافت منتقل گردید.`,
        variant: "success",
      });
      if (selectedLeadForDetail?.id === leadToDelete.id) {
        setDetailSheetOpen(false);
        setSelectedLeadForDetail(null);
      }
      setLeadToDelete(null);
      refetch();
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      queryClient.invalidateQueries({ queryKey: ["reporting"] });
    } catch (err: any) {
      setDeleteLeadError(getApiErrorMessage(err, "امکان حذف سرنخ وجود ندارد."));
    } finally {
      setDeletingLead(false);
    }
  };

  const sourceSelectOptions =
    sourceFilter && !LEAD_SOURCE_OPTIONS.includes(sourceFilter)
      ? [sourceFilter, ...LEAD_SOURCE_OPTIONS]
      : LEAD_SOURCE_OPTIONS;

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
            {isManagerOrAdmin && (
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

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={statusFilter || "all"}
              onValueChange={(val) => {
                setStatusFilter(val === "all" ? "" : val);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-[140px]" aria-label="فیلتر وضعیت سرنخ">
                <SelectValue placeholder="تمام وضعیت‌ها">
                  {({
                    new: "جدید",
                    contacted: "تماس اولیه",
                    qualified: "واجد شرایط",
                    converted: "تبدیل شده",
                    lost: "رد شده",
                  } as Record<string, string>)[statusFilter] || "تمام وضعیت‌ها"}
                </SelectValue>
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
              <SelectTrigger className="w-[140px]" aria-label="فیلتر اولویت سرنخ">
                <SelectValue placeholder="تمام اولویت‌ها">
                  {({
                    urgent: "فوری",
                    high: "بالا",
                    medium: "متوسط",
                    low: "پایین",
                  } as Record<string, string>)[priorityFilter] || "تمام اولویت‌ها"}
                </SelectValue>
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

            {/* Standalone source filter synced with ?source=... and session persistence (FR-044) */}
            <Select
              value={sourceFilter || "all"}
              onValueChange={(val) => updateSourceFilter(val === "all" ? "" : val)}
            >
              <SelectTrigger className="w-[150px]" aria-label="فیلتر منبع سرنخ">
                <SelectValue placeholder="همه منابع">
                  {sourceFilter || "همه منابع"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">همه منابع</SelectItem>
                  {sourceSelectOptions.map((src) => (
                    <SelectItem key={src} value={src}>
                      {src}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            {/* Removable active source badge (FR-044) */}
            {sourceFilter && (
              <Badge
                variant="accent"
                className="gap-1 text-[11px] font-bold inline-flex items-center pe-1"
              >
                <span>منبع: {sourceFilter}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => updateSourceFilter("")}
                  aria-label={`حذف فیلتر منبع ${sourceFilter}`}
                  className="h-4 w-4 p-0 rounded-full hover:bg-transparent"
                >
                  <X className="h-3 w-3 shrink-0" />
                </Button>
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
                        {(lead.assigned_to_name || lead.assigned_to?.full_name) && (
                          <span className="font-bold text-foreground">
                            مسئول: {lead.assigned_to_name || lead.assigned_to?.full_name}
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

                      <div className="flex items-center gap-1.5">
                        {lead.status !== "converted" && lead.status !== "lost" && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPendingStatusAction({ lead, status: "contacted" });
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
                                setPendingStatusAction({ lead, status: "qualified" });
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
                          </>
                        )}

                        {hasDeletePermission(lead) && (
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={lead.status === "converted"}
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteLeadError(null);
                              setLeadToDelete(lead);
                            }}
                            aria-label={
                              lead.status === "converted"
                                ? `حذف سرنخ ${lead.full_name} (غیرفعال برای سرنخ تبدیل‌شده)`
                                : `حذف سرنخ ${lead.full_name}`
                            }
                            title={
                              lead.status === "converted"
                                ? "امکان حذف سرنخ تبدیل‌شده به مشتری وجود ندارد"
                                : "حذف سرنخ"
                            }
                            className="h-7 w-7 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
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
            canDelete={hasDeletePermission(selectedLeadForDetail)}
            onDelete={(lead) => {
              setDeleteLeadError(null);
              setLeadToDelete(lead);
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
                <Label className="text-xs font-bold text-foreground">
                  نام و نام خانوادگی <span className="text-destructive">*</span>
                </Label>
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
                  <Label className="text-xs font-bold text-foreground">شرکت</Label>
                  <Input
                    value={leadCompany}
                    onChange={(e) => setLeadCompany(e.target.value)}
                    placeholder="نام شرکت یا کسب‌وکار"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-foreground">منبع</Label>
                  <Select value={leadSource} onValueChange={setLeadSource}>
                    <SelectTrigger className="h-11 rounded-2xl">
                      <SelectValue placeholder="انتخاب منبع">
                        {({ معرفی: "معرفی دوستان", تبلیغات: "تبلیغات کلیکی" } as Record<string, string>)[leadSource] || leadSource || "انتخاب منبع"}
                      </SelectValue>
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
                <Label className="text-xs font-bold text-foreground">اولویت</Label>
                <Select value={leadPriority} onValueChange={setLeadPriority}>
                  <SelectTrigger className="h-11 rounded-2xl">
                    <SelectValue placeholder="انتخاب اولویت">
                      {({ urgent: "فوری", high: "بالا", medium: "متوسط", low: "پایین" } as Record<string, string>)[leadPriority] || "انتخاب اولویت"}
                    </SelectValue>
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
                <Label className="text-xs font-bold text-foreground">یادداشت</Label>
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

        {/* CSV Bulk Import Dialog (hidden from DOM for sales_agent per FR-046) */}
        {isManagerOrAdmin && (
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
        )}

        {/* Large CSV Export Warning AlertDialog (FR-026) */}
        <AlertDialog open={csvWarningOpen} onOpenChange={setCsvWarningOpen}>
          <AlertDialogContent dir="rtl" className="text-start">
            <AlertDialogHeader>
              <AlertDialogTitle>هشدار حجم بالای خروجی CSV</AlertDialogTitle>
              <AlertDialogDescription>
                تعداد رکوردهای قابل دانلود برابر با{" "}
                {toPersianDigits((leadsData?.total ?? 0).toLocaleString("en-US"))} ردیف است (بیش از ۵٬۰۰۰ ردیف). دانلود فایل‌های حجیم ممکن است زمان‌بر باشد. آیا ادامه می‌دهید؟
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>انصراف</AlertDialogCancel>
              <Button
                type="button"
                onClick={async () => {
                  setCsvWarningOpen(false);
                  await executeCsvDownload();
                }}
              >
                ادامه و دانلود
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Quick Status Change Confirmation AlertDialog (FR-025) */}
        <AlertDialog
          open={Boolean(pendingStatusAction)}
          onOpenChange={(open) => {
            if (!open) setPendingStatusAction(null);
          }}
        >
          <AlertDialogContent dir="rtl" className="text-start">
            <AlertDialogHeader>
              <AlertDialogTitle>
                {pendingStatusAction?.status === "contacted"
                  ? "تایید ثبت تماس اولیه"
                  : "تایید تغییر وضعیت به واجد شرایط"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                آیا از تغییر وضعیت سرنخ «{pendingStatusAction?.lead?.full_name}» به «
                {pendingStatusAction?.status === "contacted" ? "تماس اولیه" : "واجد شرایط"}» اطمینان دارید؟
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={updatingStatus}>انصراف</AlertDialogCancel>
              <Button
                type="button"
                disabled={updatingStatus}
                onClick={async () => {
                  if (!pendingStatusAction) return;
                  await handleStatusChange(
                    pendingStatusAction.lead.id,
                    pendingStatusAction.status
                  );
                  setPendingStatusAction(null);
                }}
              >
                {updatingStatus ? "در حال ثبت..." : "تایید و ثبت"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Soft Delete Lead Confirmation AlertDialog (FR-039) */}
        <AlertDialog
          open={Boolean(leadToDelete)}
          onOpenChange={(open) => {
            if (!open) {
              setLeadToDelete(null);
              setDeleteLeadError(null);
            }
          }}
        >
          <AlertDialogContent dir="rtl" className="text-start">
            <AlertDialogHeader>
              <AlertDialogTitle>انتقال سرنخ به سطل بازیافت</AlertDialogTitle>
              <AlertDialogDescription>
                آیا از حذف سرنخ «{leadToDelete?.full_name}» و انتقال آن به سطل بازیافت اطمینان دارید؟ بعداً می‌توانید آن را از سطل بازیافت بازیابی کنید.
              </AlertDialogDescription>
            </AlertDialogHeader>

            {deleteLeadError && (
              <div
                role="alert"
                aria-live="polite"
                className="flex items-center gap-2 p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-bold"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{deleteLeadError}</span>
              </div>
            )}

            <AlertDialogFooter>
              <AlertDialogCancel disabled={deletingLead}>انصراف</AlertDialogCancel>
              <Button
                type="button"
                variant="destructive"
                disabled={deletingLead}
                onClick={handleDeleteLead}
              >
                {deletingLead ? "در حال حذف..." : "حذف سرنخ"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
  );
}
