"use client";

import React, { useState } from "react";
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
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, downloadBlob } from "@/lib/api";
import { toPersianDigits } from "@/lib/formatters";
import { CustomerResponse, CompanyResponse, Paginated } from "@/lib/types";
import { useListQuery } from "@/lib/use-list-query";
import { PaginationFooter } from "@/components/shared/pagination-footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/lib/use-toast";
import { validateIranianPhone, normalizePhone, validateEmail } from "@/lib/validations";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CustomerProfileSheet } from "@/components/customers/customer-profile-sheet";
import { CsvImportDialog } from "@/components/shared/csv-import-dialog";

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

  const handleExportCsv = async () => {
    try {
      await downloadBlob("/customers/export", "peyvand_customers.csv");
      toast({ title: "فایل خروجی با موفقیت دریافت شد", variant: "success" });
    } catch (err: any) {
      toast({
        title: "خطا در دانلود خروجی",
        description: err.message || "امکان دریافت فایل وجود ندارد",
        variant: "destructive",
      });
    }
  };

  // Form states
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custEmail, setCustEmail] = useState("");
  const [custRole, setCustRole] = useState("");
  const [custCompanyId, setCustCompanyId] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Fetch companies
  const { data: companiesData, isLoading: loadingCompanies, refetch: refetchCompanies } = useQuery({
    queryKey: ["companies"],
    queryFn: () => apiFetch<Paginated<CompanyResponse>>("/customers/companies/all"),
  });

  const companies = companiesData?.items ?? [];

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const phoneRes = validateIranianPhone(custPhone);
    if (!phoneRes.isValid) {
      setPhoneError(phoneRes.error || "شماره تلفن معتبر نیست");
      return;
    }

    if (custEmail) {
      const emailRes = validateEmail(custEmail);
      if (!emailRes.isValid) {
        setEmailError(emailRes.error || "ایمیل معتبر نیست");
        return;
      }
    }

    try {
      await apiFetch("/customers", {
        method: "POST",
        body: JSON.stringify({
          name: custName.trim(),
          phone: phoneRes.normalized,
          email: custEmail.trim() || null,
          role_title: custRole.trim() || null,
          company_id: custCompanyId || null,
        }),
      });
      setCreateCustomerOpen(false);
      setCustName("");
      setCustPhone("");
      setCustEmail("");
      setCustRole("");
      setCustCompanyId("");
      setPhoneError(null);
      setEmailError(null);
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      toast({
        title: "مخاطب جدید با موفقیت ثبت شد",
        description: `پرونده «${custName}» در سیستم ایجاد گردید`,
        variant: "success",
      });
    } catch (err: any) {
      const msg = err.detail || "خطا در ایجاد مشتری جدید.";
      setFormError(msg);
      toast({
        title: "خطا در ایجاد مشتری",
        description: msg,
        variant: "destructive",
      });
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
          <div className="flex items-center gap-1 w-full sm:w-auto">
            <button
              onClick={() => {
                setActiveTab("customers");
                setPage(1);
              }}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold transition-all ${
                activeTab === "customers"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <Users className="h-4 w-4" />
              <span>اشخاص حقیقی</span>
            </button>
            <button
              onClick={() => {
                setActiveTab("companies");
                setPage(1);
              }}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold transition-all ${
                activeTab === "companies"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <Building2 className="h-4 w-4" />
              <span>شرکت‌ها و سازمان‌ها</span>
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="جستجو در مخاطبان..."
              className="w-full h-10 rounded-2xl border border-input bg-muted/40 ps-9 pe-4 text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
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
                  <div
                    key={cust.id}
                    onClick={() => setSelectedCustomer(cust)}
                    className="p-5 rounded-3xl border border-border bg-card hover:border-primary/40 hover:shadow-md transition-all cursor-pointer space-y-4 group select-none"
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
                  </div>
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
        ) : (
          /* Companies Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {companies.map((comp: any) => (
              <div
                key={comp.id}
                className="p-5 rounded-3xl border border-border bg-card space-y-3"
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-2xl bg-secondary text-secondary-foreground flex items-center justify-center">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-foreground">{comp.name}</h3>
                    <p className="text-[11px] text-muted-foreground">{comp.industry || "سازمان"}</p>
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
                </div>
              </div>
            ))}
          </div>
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
        <Dialog open={createCustomerOpen} onOpenChange={setCreateCustomerOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>افزودن مخاطب جدید</DialogTitle>
            </DialogHeader>

            {formError && (
              <div className="p-3 rounded-2xl bg-destructive/10 text-destructive text-xs font-bold">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateCustomer} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">نام و نام خانوادگی</label>
                <Input
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  placeholder="مثال: رضا محمدی"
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
                  value={custPhone}
                  onChange={(e) => {
                    const clean = normalizePhone(e.target.value);
                    setCustPhone(clean);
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
                    setCustPhone(clean);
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
                <label className="text-xs font-bold text-foreground">پست الکترونیکی</label>
                <Input
                  type="email"
                  dir="ltr"
                  value={custEmail}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustEmail(val);
                    if (val.trim()) {
                      const res = validateEmail(val);
                      setEmailError(res.isValid ? null : res.error || null);
                    } else {
                      setEmailError(null);
                    }
                  }}
                  placeholder="info@example.com"
                  className={emailError ? "border-destructive focus-visible:ring-destructive" : ""}
                />
                {emailError && (
                  <p className="text-[11px] font-bold text-destructive">{emailError}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">سمت شغلی</label>
                <Input
                  value={custRole}
                  onChange={(e) => setCustRole(e.target.value)}
                  placeholder="مدیر بازرگانی"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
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

        {/* CSV Bulk Import Dialog */}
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
      </div>
  );
}
