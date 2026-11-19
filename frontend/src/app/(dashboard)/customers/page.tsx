"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Users,
  Building2,
  Search,
  Plus,
  Phone,
  Mail,
  Tag,
  ChevronLeft,
  ChevronRight,
  Filter,
  UserCheck,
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
import { CustomerProfileSheet } from "@/components/customers/customer-profile-sheet";
import { CsvImportDialog } from "@/components/shared/csv-import-dialog";

export default function CustomersPage() {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<"customers" | "companies">("customers");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [createCustomerOpen, setCreateCustomerOpen] = useState(false);
  const [createCompanyOpen, setCreateCompanyOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const handleExportCsv = async () => {
    try {
      await downloadBlob("/customers/export", "peyvand_customers.csv");
    } catch (err: any) {
      alert(err.message || "خطا در دانلود خروجی");
    }
  };

  // Form states
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custEmail, setCustEmail] = useState("");
  const [custRole, setCustRole] = useState("");
  const [custCompanyId, setCustCompanyId] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  // Fetch customers
  const { data: customersData, isLoading: loadingCustomers, refetch: refetchCustomers } = useQuery({
    queryKey: ["customers", page, search],
    queryFn: () =>
      apiFetch<any>(
        `/customers?page=${page}&page_size=12${search ? `&search=${encodeURIComponent(search)}` : ""}`
      ),
  });

  // Fetch companies
  const { data: companiesData, isLoading: loadingCompanies, refetch: refetchCompanies } = useQuery({
    queryKey: ["companies"],
    queryFn: () => apiFetch<any>("/customers/companies/all"),
  });

  const companies = companiesData?.items ?? [];

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      await apiFetch("/customers", {
        method: "POST",
        body: JSON.stringify({
          name: custName,
          phone: custPhone,
          email: custEmail || null,
          role_title: custRole || null,
          company_id: custCompanyId || null,
        }),
      });
      setCreateCustomerOpen(false);
      setCustName("");
      setCustPhone("");
      setCustEmail("");
      setCustRole("");
      setCustCompanyId("");
      queryClient.invalidateQueries({ queryKey: ["customers"] });
    } catch (err: any) {
      setFormError(err.detail || "خطا در ایجاد مشتری جدید.");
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
                {customersData?.items?.map((cust: any) => (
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
              {customersData?.total_pages > 1 && (
                <div className="flex items-center justify-between pt-4 text-xs text-muted-foreground">
                  <span>
                    نمایش صفحه {toPersianDigits(customersData.page)} از{" "}
                    {toPersianDigits(customersData.total_pages)} (مجموع{" "}
                    {toPersianDigits(customersData.total)} مخاطب)
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={customersData.page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      <ChevronRight className="h-4 w-4 ms-1" />
                      قبلی
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={customersData.page >= customersData.total_pages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      بعدی
                      <ChevronLeft className="h-4 w-4 me-1" />
                    </Button>
                  </div>
                </div>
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
                <label className="text-xs font-bold text-foreground">شماره تماس همراه</label>
                <Input
                  type="tel"
                  dir="ltr"
                  value={custPhone}
                  onChange={(e) => setCustPhone(e.target.value)}
                  placeholder="09121234567"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">پست الکترونیکی</label>
                <Input
                  type="email"
                  dir="ltr"
                  value={custEmail}
                  onChange={(e) => setCustEmail(e.target.value)}
                  placeholder="info@example.com"
                />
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
