"use client";

import React, { useState, useDeferredValue } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Users,
  Building2,
  Search,
  Plus,
  Phone,
  Mail,
  ChevronLeft,
  UserCheck,
  Download,
  Upload,
  Pencil,
  Trash2,
  AlertCircle,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, downloadBlob, getApiErrorMessage } from "@/lib/api";
import { toPersianDigits } from "@/lib/formatters";
import { CustomerResponse, CompanyResponse, Paginated } from "@/lib/types";
import { useListQuery } from "@/lib/use-list-query";
import { PaginationFooter } from "@/components/shared/pagination-footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PhoneField } from "@/components/shared/phone-field";
import { EmailField } from "@/components/shared/email-field";
import { useToast } from "@/lib/use-toast";
import { validateIranianPhone, normalizePhone, validateEmail } from "@/lib/validations";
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
import { CustomerProfileSheet } from "@/components/customers/customer-profile-sheet";
import { CompanyDialog } from "@/components/customers/company-dialog";
import { CsvImportDialog } from "@/components/shared/csv-import-dialog";

const LARGE_CSV_ROW_THRESHOLD = 5000;

export default function CustomersPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<"customers" | "companies">("customers");
  const {
    page,
    setPage,
    search,
    setSearch,
    data: customersData,
    isLoading: loadingCustomers,
    refetch: refetchCustomers,
  } = useListQuery<CustomerResponse>("/customers");
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [createCustomerOpen, setCreateCustomerOpen] = useState(false);
  const [createCompanyOpen, setCreateCompanyOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [csvWarningOpen, setCsvWarningOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<any | null>(null);
  const [companyToDelete, setCompanyToDelete] = useState<any | null>(null);
  const [deleteCompanyError, setDeleteCompanyError] = useState<string | null>(null);
  const [deletingCompany, setDeletingCompany] = useState(false);

  const isManagerOrAdmin = user?.role === "admin" || user?.role === "sales_manager";

  const executeCsvDownload = async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      const qs = params.toString();
      await downloadBlob(`/customers/export${qs ? `?${qs}` : ""}`, "peyvand_customers.csv");
      toast({ title: "فایل خروجی با موفقیت دریافت شد", variant: "success" });
    } catch (err: any) {
      toast({
        title: "خطا در دانلود خروجی",
        description: getApiErrorMessage(err, "امکان دریافت فایل وجود ندارد"),
        variant: "destructive",
      });
    }
  };

  const handleExportCsv = async () => {
    const totalRows = customersData?.total ?? 0;
    if (totalRows > LARGE_CSV_ROW_THRESHOLD) {
      setCsvWarningOpen(true);
      return;
    }
    await executeCsvDownload();
  };

  // Form states
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custEmail, setCustEmail] = useState("");
  const [custRole, setCustRole] = useState("");
  const [custCompanyId, setCustCompanyId] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const resetCustomerForm = () => {
    setCustName("");
    setCustPhone("");
    setCustEmail("");
    setCustRole("");
    setCustCompanyId("");
    setNameError(null);
    setPhoneError(null);
    setEmailError(null);
    setFormError(null);
  };

  // Fetch companies (filtered server-side when Companies tab search is active per FR-042)
  const deferredCompanySearch = useDeferredValue(activeTab === "companies" ? search : "");
  const { data: companiesData, isLoading: loadingCompanies, refetch: refetchCompanies } = useQuery({
    queryKey: ["companies", deferredCompanySearch],
    queryFn: () => {
      const trimmed = deferredCompanySearch.trim();
      const qs = trimmed ? `?search=${encodeURIComponent(trimmed)}` : "";
      return apiFetch<Paginated<CompanyResponse>>(`/customers/companies/all${qs}`);
    },
  });

  const companies = companiesData?.items ?? [];

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setNameError(null);
    setPhoneError(null);
    setEmailError(null);

    const trimmedName = custName.trim();
    if (!trimmedName) {
      setNameError("لطفاً نام و نام خانوادگی مخاطب را وارد نمایید.");
      return;
    }

    const trimmedPhone = custPhone.trim();
    if (!trimmedPhone) {
      setPhoneError("لطفاً شماره تلفن همراه را وارد نمایید.");
      return;
    }

    const phoneRes = validateIranianPhone(trimmedPhone);
    if (!phoneRes.isValid) {
      setPhoneError(phoneRes.error || "شماره تلفن معتبر نیست");
      return;
    }

    if (custEmail.trim()) {
      const emailRes = validateEmail(custEmail.trim());
      if (!emailRes.isValid) {
        setEmailError(emailRes.error || "ایمیل معتبر نیست");
        return;
      }
    }

    try {
      await apiFetch("/customers", {
        method: "POST",
        body: JSON.stringify({
          name: trimmedName,
          phone: phoneRes.normalized,
          email: custEmail.trim() || null,
          role_title: custRole.trim() || null,
          company_id: custCompanyId && custCompanyId !== "none" ? custCompanyId : null,
        }),
      });
      setCreateCustomerOpen(false);
      resetCustomerForm();
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      toast({
        title: "مخاطب جدید با موفقیت ثبت شد",
        description: `پرونده «${trimmedName}» در سیستم ایجاد گردید`,
        variant: "success",
      });
    } catch (err: any) {
      // Single-channel error display: banner inside dialog (T037)
      const msg = getApiErrorMessage(err, "خطا در ایجاد مشتری جدید.");
      setFormError(msg);
    }
  };

  const handleDeleteCompany = async () => {
    if (!companyToDelete) return;
    setDeleteCompanyError(null);
    setDeletingCompany(true);
    try {
      await apiFetch(`/customers/companies/${companyToDelete.id}`, {
        method: "DELETE",
      });
      refetchCompanies();
      queryClient.invalidateQueries({ queryKey: ["companies"] });
      toast({
        title: "شرکت با موفقیت حذف شد",
        description: `شرکت «${companyToDelete.name}» به سطل بازیافت منتقل گردید`,
        variant: "success",
      });
      setCompanyToDelete(null);
    } catch (err: any) {
      setDeleteCompanyError(getApiErrorMessage(err, "امکان حذف شرکت وجود ندارد."));
    } finally {
      setDeletingCompany(false);
    }
  };

  return (
    <div className="space-y-6">
        {/* Page Title & Actions */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-black text-foreground tracking-tight">
              بانک مخاطبان و مشتریان
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              مدیریت اشخاص حقیقی، شرکت‌ها و تاریخچه تعاملات تجاری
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
            {activeTab === "customers" ? (
              <Button onClick={() => setCreateCustomerOpen(true)} className="gap-2 h-9 rounded-2xl text-xs">
                <Plus className="h-4 w-4" />
                <span>مشتری جدید</span>
              </Button>
            ) : (
              <Button onClick={() => setCreateCompanyOpen(true)} className="gap-2 h-9 rounded-2xl text-xs">
                <Plus className="h-4 w-4" />
                <span>شرکت جدید</span>
              </Button>
            )}
          </div>
        </div>

        {/* Tab Selection & Search Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-2 rounded-3xl bg-card border border-border">
          <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v as typeof activeTab); setPage(1); }} className="w-full sm:w-auto">
            <TabsList className="flex w-full sm:w-auto gap-1 h-auto rounded-2xl bg-transparent p-0">
              <TabsTrigger
                value="customers"
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm text-muted-foreground data-[state=inactive]:hover:bg-muted"
              >
                <Users className="h-4 w-4" />
                <span>اشخاص حقیقی</span>
              </TabsTrigger>
              <TabsTrigger
                value="companies"
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm text-muted-foreground data-[state=inactive]:hover:bg-muted"
              >
                <Building2 className="h-4 w-4" />
                <span>شرکت‌ها و سازمان‌ها</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="relative w-full sm:w-72">
            <Input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={
                activeTab === "companies"
                  ? "جستجو در شرکت‌ها (نام، صنعت، تلفن)..."
                  : "جستجو در مخاطبان..."
              }
              className="w-full h-10 rounded-2xl bg-muted/40 ps-9 pe-4 text-xs font-bold text-foreground"
            />
            <Search className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
          </div>
        </div>

        {/* Customer Cards Grid */}
        {activeTab === "customers" ? (
          loadingCustomers ? (
            <div className="text-center py-16 text-xs text-muted-foreground">
              در حال دریافت فهرست مشتریان...
            </div>
          ) : customersData?.items?.length === 0 ? (
            <div className="text-center py-16 rounded-3xl border border-dashed border-border bg-card/40 space-y-3">
              <Users className="mx-auto h-10 w-10 text-muted-foreground opacity-40" />
              <p className="text-xs font-bold text-muted-foreground">
                هیچ مشتری یا مخاطبی یافت نشد.
              </p>
              <Button size="sm" onClick={() => setCreateCustomerOpen(true)}>
                افزودن اولین مخاطب
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {customersData?.items?.map((cust) => (
                  <Card
                    key={cust.id}
                    onClick={() => setSelectedCustomer(cust)}
                    className="p-5 hover:border-primary/40 hover:shadow-md transition-all cursor-pointer space-y-4 group select-none"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-2xl bg-muted text-foreground font-black flex items-center justify-center text-sm group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                          {cust.name?.slice(0, 1) || "م"}
                        </div>
                        <div>
                          <h3 className="text-sm font-extrabold text-foreground group-hover:text-primary transition-colors">
                            {cust.name}
                          </h3>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            {cust.role_title || "مخاطب مستقیم"}
                          </p>
                        </div>
                      </div>

                      {cust.company && (
                        <Badge variant="secondary" className="text-[10px]">
                          {cust.company.name}
                        </Badge>
                      )}
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-border/50 text-xs text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                        <span dir="ltr">{toPersianDigits(cust.phone)}</span>
                      </div>
                      {cust.email && (
                        <div className="flex items-center gap-2">
                          <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="truncate">{cust.email}</span>
                        </div>
                      )}
                    </div>

                    <div className="pt-2 flex items-center justify-between text-[11px] text-muted-foreground border-t border-border/50">
                      <span>منبع: {cust.source}</span>
                      <span className="text-primary font-bold inline-flex items-center gap-0.5">
                        مشاهده پرونده
                        <ChevronLeft className="h-3 w-3" />
                      </span>
                    </div>
                  </Card>
                ))}
              </div>

              {/* Pagination */}
              {customersData && (
                <PaginationFooter
                  page={customersData.page}
                  totalPages={customersData.total_pages}
                  total={customersData.total}
                  onPageChange={setPage}
                  itemLabel="مخاطب"
                />
              )}
            </div>
          )
        ) : loadingCompanies ? (
          <div className="text-center py-16 text-xs text-muted-foreground">
            در حال دریافت فهرست شرکت‌ها...
          </div>
        ) : (
          /* Companies Grid */
          companies.length === 0 ? (
            <div className="text-center py-16 rounded-3xl border border-dashed border-border bg-card/40 space-y-3">
              <Building2 className="mx-auto h-10 w-10 text-muted-foreground opacity-40" />
              <p className="text-xs font-bold text-muted-foreground">
                هیچ شرکت یا سازمانی ثبت نشده است.
              </p>
              <Button size="sm" onClick={() => setCreateCompanyOpen(true)}>
                افزودن اولین شرکت
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {companies.map((comp: any) => (
                <Card
                  key={comp.id}
                  className="p-5 rounded-3xl border border-border bg-card space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-2xl bg-secondary text-secondary-foreground flex items-center justify-center">
                        <Building2 className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-extrabold text-foreground">{comp.name}</h3>
                        <p className="text-[11px] text-muted-foreground">{comp.industry || "سازمان"}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setEditingCompany(comp)}
                        className="h-8 w-8 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted"
                        title="ویرایش شرکت"
                        aria-label={`ویرایش شرکت ${comp.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setDeleteCompanyError(null);
                          setCompanyToDelete(comp);
                        }}
                        className="h-8 w-8 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        title="حذف شرکت"
                        aria-label={`حذف شرکت ${comp.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs text-muted-foreground pt-2 border-t border-border/50">
                    {comp.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5" />
                        <span dir="ltr">{toPersianDigits(comp.phone)}</span>
                      </div>
                    )}
                    {comp.website && (
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-primary truncate">{comp.website}</span>
                      </div>
                    )}
                    {comp.address && (
                      <div className="text-[11px] text-muted-foreground line-clamp-1 pt-1">
                        {comp.address}
                      </div>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )
        )}

        {/* Selected Customer Profile Sheet */}
        {selectedCustomer && (
          <CustomerProfileSheet
            customer={selectedCustomer}
            onClose={() => setSelectedCustomer(null)}
            onUpdated={() => {
              refetchCustomers();
              setSelectedCustomer(null);
            }}
          />
        )}

        {/* Create Customer Dialog */}
        <Dialog
          open={createCustomerOpen}
          onOpenChange={(open) => {
            setCreateCustomerOpen(open);
            if (!open) resetCustomerForm();
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>افزودن مخاطب جدید</DialogTitle>
            </DialogHeader>

            {formError && (
              <div
                role="alert"
                aria-live="polite"
                className="p-3 rounded-2xl bg-destructive/10 text-destructive text-xs font-bold"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateCustomer} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground">
                  نام و نام خانوادگی <span className="text-destructive">*</span>
                </Label>
                <Input
                  value={custName}
                  onChange={(e) => {
                    setCustName(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                  placeholder="مثال: رضا محمدی"
                  className={nameError ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                {nameError && (
                  <p className="text-[11px] font-bold text-destructive">{nameError}</p>
                )}
              </div>

              <PhoneField
                value={custPhone}
                onChange={setCustPhone}
                error={phoneError || undefined}
                required
              />

              <EmailField
                value={custEmail}
                onChange={setCustEmail}
                error={emailError || undefined}
              />

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground">سمت شغلی</Label>
                <Input
                  value={custRole}
                  onChange={(e) => setCustRole(e.target.value)}
                  placeholder="مدیر بازرگانی"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground">شرکت یا سازمان مرتبط</Label>
                <Select
                  value={custCompanyId || "none"}
                  onValueChange={(val) => setCustCompanyId(val === "none" ? "" : val)}
                >
                  <SelectTrigger className="h-10 rounded-2xl text-xs font-bold" aria-label="انتخاب شرکت یا سازمان">
                    <SelectValue placeholder="انتخاب شرکت (اختیاری)...">
                      {custCompanyId
                        ? companies.find((comp: any) => comp.id === custCompanyId)?.name || "بدون شرکت (مخاطب حقیقی)"
                        : "بدون شرکت (مخاطب حقیقی)"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="none">بدون شرکت (مخاطب حقیقی)</SelectItem>
                      {companies.map((comp: any) => (
                        <SelectItem key={comp.id} value={comp.id}>
                          {comp.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-border/50">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateCustomerOpen(false)}
                >
                  انصراف
                </Button>
                <Button type="submit">ذخیره مخاطب</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Company Create / Edit Dialog */}
        <CompanyDialog
          open={createCompanyOpen || Boolean(editingCompany)}
          onOpenChange={(open) => {
            if (!open) {
              setCreateCompanyOpen(false);
              setEditingCompany(null);
            }
          }}
          company={editingCompany}
          onSuccess={() => {
            refetchCompanies();
            queryClient.invalidateQueries({ queryKey: ["companies"] });
          }}
        />

        {/* Delete Company Confirmation Alert Dialog with persistent 409 error (FR-027) */}
        <AlertDialog
          open={Boolean(companyToDelete)}
          onOpenChange={(open) => {
            if (!open) {
              setCompanyToDelete(null);
              setDeleteCompanyError(null);
            }
          }}
        >
          <AlertDialogContent dir="rtl" className="text-start">
            <AlertDialogHeader>
              <AlertDialogTitle>حذف شرکت یا سازمان</AlertDialogTitle>
              <AlertDialogDescription>
                آیا از حذف شرکت «{companyToDelete?.name}» اطمینان دارید؟ در صورت وجود مخاطب فعال در این شرکت، ابتدا باید مخاطبین را منتقل یا حذف نمایید.
              </AlertDialogDescription>
            </AlertDialogHeader>

            {deleteCompanyError && (
              <div
                role="alert"
                aria-live="polite"
                className="flex items-start gap-2 p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-bold leading-relaxed"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{deleteCompanyError}</span>
              </div>
            )}

            <AlertDialogFooter>
              <AlertDialogCancel disabled={deletingCompany}>انصراف</AlertDialogCancel>
              <Button
                type="button"
                variant="destructive"
                onClick={handleDeleteCompany}
                disabled={deletingCompany}
              >
                {deletingCompany ? "در حال حذف..." : "حذف شرکت"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* CSV Bulk Import Dialog (hidden from DOM for sales_agent per FR-046) */}
        {isManagerOrAdmin && (
          <CsvImportDialog
            open={importModalOpen}
            onOpenChange={setImportModalOpen}
            title="ورود گروهی مشتریان از اکسل / CSV"
            importEndpoint="/customers/import"
            templateEndpoint="/customers/template"
            templateFilename="customers_template.csv"
            onSuccess={() => {
              queryClient.invalidateQueries({ queryKey: ["customers"] });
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
                {toPersianDigits((customersData?.total ?? 0).toLocaleString("en-US"))} ردیف است (بیش از ۵٬۰۰۰ ردیف). دانلود فایل‌های حجیم ممکن است زمان‌بر باشد. آیا ادامه می‌دهید؟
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
      </div>
  );
}
