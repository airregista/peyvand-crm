"use client";

import React, { useState, useEffect, useDeferredValue } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Users,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
  UserPlus,
  AlertCircle,
  RefreshCw,
  Target,
  Trash2,
  Check,
  X,
  Clock,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, getApiErrorMessage } from "@/lib/api";
import { toPersianDigits, formatMoney } from "@/lib/formatters";
import { roleLabelMap } from "@/lib/label-maps";
import { validateIranianPhone, validateEmail } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EditUserQuotaDialog } from "@/components/analytics/edit-user-quota-dialog";
import { PaginationFooter } from "@/components/shared/pagination-footer";
import { PhoneField } from "@/components/shared/phone-field";
import { EmailField } from "@/components/shared/email-field";
import { MoneyField } from "@/components/shared/money-field";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/lib/use-toast";
import { AccessRestrictedView } from "@/components/shared/access-restricted-view";

interface AdminUser {
  id: string;
  phone: string;
  full_name: string;
  email?: string | null;
  role: "admin" | "sales_manager" | "sales_agent" | string;
  is_active: boolean;
  monthly_quota?: number | null;
  created_at?: string;
}

interface PaginatedUsersResponse {
  items: AdminUser[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  counts: {
    active: number;
    pending: number;
  };
}

const USERS_PAGE_SIZE = 20;

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const isAdmin = currentUser?.role === "admin";

  const [activeTab, setActiveTab] = useState<"all" | "pending">("all");
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearch = useDeferredValue(searchQuery);
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [quotaModalUser, setQuotaModalUser] = useState<AdminUser | null>(null);

  // Pending approval role selections
  const [pendingRoles, setPendingRoles] = useState<Record<string, string>>({});
  const [userToReject, setUserToReject] = useState<AdminUser | null>(null);
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);

  // Delete user confirmation state
  const [userToDelete, setUserToDelete] = useState<AdminUser | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Create user dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [newFullName, setNewFullName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState("sales_agent");
  const [newQuota, setNewQuota] = useState<number>(0);
  const [createNameError, setCreateNameError] = useState<string | null>(null);
  const [createPhoneError, setCreatePhoneError] = useState<string | null>(null);
  const [createEmailError, setCreateEmailError] = useState<string | null>(null);
  const [createFormError, setCreateFormError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Reset page when filters or tab change
  useEffect(() => {
    setPage(1);
  }, [activeTab, deferredSearch, roleFilter, statusFilter]);

  const effectiveIsActiveParam =
    activeTab === "pending"
      ? "false"
      : statusFilter === "active"
      ? "true"
      : statusFilter === "inactive"
      ? "false"
      : undefined;

  const {
    data: rawData,
    isLoading,
    isRefetching,
    refetch,
  } = useQuery<PaginatedUsersResponse | AdminUser[]>({
    queryKey: [
      "admin-users",
      activeTab,
      page,
      deferredSearch,
      roleFilter,
      statusFilter,
    ],
    queryFn: () => {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("page_size", String(USERS_PAGE_SIZE));
      if (deferredSearch.trim()) params.set("search", deferredSearch.trim());
      if (roleFilter !== "all") params.set("role", roleFilter);
      if (effectiveIsActiveParam !== undefined) {
        params.set("is_active", effectiveIsActiveParam);
      }
      return apiFetch<PaginatedUsersResponse | AdminUser[]>(
        `/auth/users?${params.toString()}`
      );
    },
    enabled: isAdmin,
  });

  // Normalize response (handles paginated object or legacy array defensively)
  const usersData: PaginatedUsersResponse = Array.isArray(rawData)
    ? {
        items: rawData,
        total: rawData.length,
        page: 1,
        page_size: USERS_PAGE_SIZE,
        total_pages: 1,
        counts: {
          active: rawData.filter((u) => u.is_active).length,
          pending: rawData.filter((u) => !u.is_active).length,
        },
      }
    : rawData ?? {
        items: [],
        total: 0,
        page,
        page_size: USERS_PAGE_SIZE,
        total_pages: 1,
        counts: { active: 0, pending: 0 },
      };

  const users = usersData.items;
  const activeCount = usersData.counts?.active ?? 0;
  const pendingCount = usersData.counts?.pending ?? 0;

  // Return to a valid page if last item on the final page was deleted
  useEffect(() => {
    if (!isLoading && usersData.total_pages > 0 && page > usersData.total_pages) {
      setPage(usersData.total_pages);
    }
  }, [isLoading, usersData.total_pages, page]);

  // Guard: if user is not admin, show uniform access-restricted view
  if (!isAdmin) {
    return (
      <AccessRestrictedView description="بخش مدیریت کاربران و سطوح دسترسی منحصراً در اختیار مدیر ارشد سیستم است." />
    );
  }

  const resetCreateForm = () => {
    setNewFullName("");
    setNewPhone("");
    setNewEmail("");
    setNewRole("sales_agent");
    setNewQuota(0);
    setCreateNameError(null);
    setCreatePhoneError(null);
    setCreateEmailError(null);
    setCreateFormError(null);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateNameError(null);
    setCreatePhoneError(null);
    setCreateEmailError(null);
    setCreateFormError(null);

    const trimmedName = newFullName.trim();
    if (!trimmedName) {
      setCreateNameError("لطفاً نام و نام خانوادگی کاربر را وارد کنید.");
      return;
    }

    const phoneValidation = validateIranianPhone(newPhone.trim());
    if (!phoneValidation.isValid) {
      setCreatePhoneError(phoneValidation.error || "شماره موبایل معتبر نیست.");
      return;
    }

    if (newEmail.trim()) {
      const emailValidation = validateEmail(newEmail.trim());
      if (!emailValidation.isValid) {
        setCreateEmailError(emailValidation.error || "ایمیل معتبر نیست.");
        return;
      }
    }

    setCreating(true);
    try {
      await apiFetch("/auth/users", {
        method: "POST",
        body: JSON.stringify({
          full_name: trimmedName,
          phone: phoneValidation.normalized,
          email: newEmail.trim() || null,
          role: newRole,
          monthly_quota: newQuota > 0 ? newQuota : null,
        }),
      });

      toast({
        title: "کاربر جدید ایجاد شد",
        description: `حساب «${trimmedName}» با نقش ${roleLabelMap[newRole] || newRole} فعال گردید.`,
        variant: "success",
      });
      setCreateOpen(false);
      resetCreateForm();
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    } catch (err) {
      setCreateFormError(getApiErrorMessage(err, "امکان ایجاد کاربر جدید وجود ندارد."));
    } finally {
      setCreating(false);
    }
  };

  const handleRoleChange = async (userId: string, newRoleValue: string) => {
    if (userId === currentUser?.id) {
      toast({
        title: "خطای تغییر نقش",
        description: "امکان تغییر نقش حساب کاربری خودتان وجود ندارد",
        variant: "destructive",
      });
      return;
    }

    setUpdatingUserId(userId);
    try {
      await apiFetch(`/auth/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({ role: newRoleValue }),
      });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast({
        title: "نقش کاربر با موفقیت تغییر یافت",
        description: `نقش جدید: ${roleLabelMap[newRoleValue] || newRoleValue}`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "خطا در تغییر نقش کاربر",
        description: getApiErrorMessage(err, "امکان تغییر نقش وجود ندارد"),
        variant: "destructive",
      });
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleStatusToggle = async (userId: string, currentStatus: boolean) => {
    if (userId === currentUser?.id) {
      toast({
        title: "خطای تغییر وضعیت",
        description: "امکان غیرفعال‌سازی یا تغییر نقش حساب کاربری خودتان وجود ندارد",
        variant: "destructive",
      });
      return;
    }

    const nextStatus = !currentStatus;
    setUpdatingUserId(userId);
    try {
      await apiFetch(`/auth/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: nextStatus }),
      });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast({
        title: nextStatus ? "حساب کاربر فعال شد" : "حساب کاربر غیرفعال شد",
        description: nextStatus
          ? "کاربر اکنون مجاز به ورود به سامانه است"
          : "دسترسی کاربر به سامانه مسدود گردید",
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "خطا در تغییر وضعیت دسترسی",
        description: getApiErrorMessage(err, "امکان تغییر وضعیت وجود ندارد"),
        variant: "destructive",
      });
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleApprovePending = async (targetUser: AdminUser) => {
    const selectedRole = pendingRoles[targetUser.id] || targetUser.role || "sales_agent";
    setUpdatingUserId(targetUser.id);
    try {
      await apiFetch(`/auth/users/${targetUser.id}/approve`, {
        method: "PATCH",
        body: JSON.stringify({
          is_active: true,
          role: selectedRole,
        }),
      });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast({
        title: "کاربر تایید و فعال شد",
        description: `حساب «${targetUser.full_name}» با نقش ${roleLabelMap[selectedRole] || selectedRole} فعال گردید.`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "خطا در تایید کاربر",
        description: getApiErrorMessage(err, "امکان تایید کاربر وجود ندارد."),
        variant: "destructive",
      });
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleRejectPending = async () => {
    if (!userToReject) return;
    setRejectError(null);
    setRejecting(true);
    try {
      await apiFetch(`/auth/users/${userToReject.id}`, {
        method: "DELETE",
      });
      toast({
        title: "درخواست ثبت‌نام رد شد",
        description: `درخواست «${userToReject.full_name}» حذف و شماره موبایل آزاد شد.`,
        variant: "success",
      });
      setUserToReject(null);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    } catch (err) {
      setRejectError(getApiErrorMessage(err, "امکان رد درخواست وجود ندارد."));
    } finally {
      setRejecting(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      await apiFetch(`/auth/users/${userToDelete.id}`, {
        method: "DELETE",
      });
      toast({
        title: "کاربر با موفقیت حذف شد",
        description: `حساب «${userToDelete.full_name}» از سامانه حذف گردید.`,
        variant: "success",
      });
      setUserToDelete(null);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    } catch (err) {
      setDeleteError(getApiErrorMessage(err, "امکان حذف کاربر وجود ندارد."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 font-vazirmatn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-foreground tracking-tight flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-primary" />
            <span>مدیریت کاربران و سطوح دسترسی</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            مشاهده، تایید درخواست‌های عضویت، تعیین نقش‌های سازمانی (RBAC) و کنترل دسترسی کاربران سامانه
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="gap-1.5 py-1 px-3 text-xs font-bold">
            <UserCheck className="h-3.5 w-3.5 text-success" />
            <span>{toPersianDigits(activeCount)} فعال</span>
          </Badge>
          <Badge variant="secondary" className="gap-1.5 py-1 px-3 text-xs font-bold">
            <Clock className="h-3.5 w-3.5 text-warning" />
            <span>{toPersianDigits(pendingCount)} در انتظار تایید</span>
          </Badge>
          <Button
            size="sm"
            onClick={() => setCreateOpen(true)}
            className="gap-1.5 text-xs font-bold"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>افزودن کاربر</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isRefetching}
            className="gap-1.5 text-xs font-bold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefetching ? "animate-spin" : ""}`} />
            <span>بروزرسانی</span>
          </Button>
        </div>
      </div>

      {/* Tabs: All Users vs Pending Approval */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "all" | "pending")}
        className="w-full"
      >
        <TabsList className="grid w-full sm:w-auto sm:inline-grid grid-cols-2">
          <TabsTrigger value="all" className="gap-2 text-xs font-bold">
            <Users className="h-3.5 w-3.5" />
            <span>همه کاربران</span>
          </TabsTrigger>
          <TabsTrigger value="pending" className="gap-2 text-xs font-bold">
            <Clock className="h-3.5 w-3.5" />
            <span>در انتظار تایید</span>
            {pendingCount > 0 && (
              <Badge variant="accent" className="px-1.5 py-0 text-[10px]">
                {toPersianDigits(pendingCount)}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Filter and Search Bar */}
      <Card className="p-4 border-border bg-card">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی نام، شماره موبایل یا ایمیل..."
              className="ps-9 text-xs"
            />
          </div>

          <div className="w-full sm:w-48">
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="text-xs" aria-label="فیلتر نقش کاربر">
                <SelectValue placeholder="همه نقش‌ها">
                  {roleFilter === "all" ? "همه نقش‌ها" : roleLabelMap[roleFilter] || "همه نقش‌ها"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه نقش‌ها</SelectItem>
                {Object.entries(roleLabelMap).map(([roleKey, roleLabel]) => (
                  <SelectItem key={roleKey} value={roleKey}>
                    {roleLabel}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {activeTab === "all" && (
            <div className="w-full sm:w-44">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="text-xs" aria-label="فیلتر وضعیت کاربر">
                  <SelectValue placeholder="همه وضعیت‌ها">
                    {({
                      all: "همه وضعیت‌ها",
                      active: "فعال",
                      inactive: "غیرفعال / در انتظار",
                    } as Record<string, string>)[statusFilter] || "همه وضعیت‌ها"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">همه وضعیت‌ها</SelectItem>
                  <SelectItem value="active">فعال</SelectItem>
                  <SelectItem value="inactive">غیرفعال / در انتظار</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </Card>

      {/* Content Area */}
      {isLoading ? (
        <Card className="p-12 text-center text-xs text-muted-foreground">
          در حال بارگذاری لیست کاربران...
        </Card>
      ) : users.length === 0 ? (
        <Card className="p-12 text-center space-y-3 border-dashed">
          <Users className="mx-auto h-10 w-10 text-muted-foreground opacity-40" />
          <p className="text-xs font-bold text-muted-foreground">
            {activeTab === "pending"
              ? "هیچ کاربری در انتظار تایید نیست."
              : "هیچ کاربری با مشخصات وارد شده یافت نشد."}
          </p>
        </Card>
      ) : activeTab === "pending" ? (
        <>
          {/* Pending Users Desktop Table (>= md) */}
          <Card className="hidden md:block overflow-hidden border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="text-start">نام و مشخصات متقاضی</TableHead>
                  <TableHead className="text-start">شماره تماس</TableHead>
                  <TableHead className="text-start w-52">انتخاب نقش</TableHead>
                  <TableHead className="text-start w-56">عملیات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => {
                  const selectedRole = pendingRoles[u.id] || u.role || "sales_agent";
                  const isBusy = updatingUserId === u.id;
                  return (
                    <TableRow key={u.id} className="hover:bg-muted/20">
                      <TableCell className="text-start font-medium">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-full bg-warning/15 text-warning flex items-center justify-center text-xs font-black shrink-0">
                            {u.full_name ? u.full_name.charAt(0) : "ک"}
                          </div>
                          <div>
                            <span className="text-xs font-bold text-foreground block">
                              {u.full_name || "بدون نام"}
                            </span>
                            {u.email && (
                              <span className="text-[11px] text-muted-foreground">
                                {u.email}
                              </span>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-start text-xs font-medium text-muted-foreground">
                        {toPersianDigits(u.phone)}
                      </TableCell>
                      <TableCell className="text-start">
                        <Select
                          value={selectedRole}
                          onValueChange={(val) =>
                            setPendingRoles((prev) => ({ ...prev, [u.id]: val }))
                          }
                          disabled={isBusy}
                        >
                          <SelectTrigger
                            className="h-8 text-xs font-bold"
                            aria-label={`انتخاب نقش برای ${u.full_name}`}
                          >
                            <SelectValue>
                              {roleLabelMap[pendingRoles[u.id] ?? u.role] || pendingRoles[u.id] || u.role}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(roleLabelMap).map(([roleKey, roleLabel]) => (
                              <SelectItem key={roleKey} value={roleKey}>
                                {roleLabel}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-start">
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            onClick={() => handleApprovePending(u)}
                            disabled={isBusy}
                            className="h-8 text-xs font-bold gap-1"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>تایید</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => {
                              setRejectError(null);
                              setUserToReject(u);
                            }}
                            disabled={isBusy}
                            className="h-8 text-xs font-bold gap-1"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>رد</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>

          {/* Pending Users Mobile Cards (< md) */}
          <div className="block md:hidden space-y-3">
            {users.map((u) => {
              const selectedRole = pendingRoles[u.id] || u.role || "sales_agent";
              const isBusy = updatingUserId === u.id;
              return (
                <Card key={u.id} className="p-4 border-border bg-card space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-foreground">
                        {u.full_name || "بدون نام"}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {toPersianDigits(u.phone)}
                      </p>
                    </div>
                    <Badge variant="secondary" className="text-[10px] font-bold">
                      در انتظار تایید
                    </Badge>
                  </div>

                  <div>
                    <p className="text-[11px] font-bold text-muted-foreground mb-1">
                      نقش تخصیصی
                    </p>
                    <Select
                      value={selectedRole}
                      onValueChange={(val) =>
                        setPendingRoles((prev) => ({ ...prev, [u.id]: val }))
                      }
                      disabled={isBusy}
                    >
                      <SelectTrigger
                        className="h-9 text-xs font-bold"
                        aria-label={`انتخاب نقش برای ${u.full_name}`}
                      >
                        <SelectValue>
                          {roleLabelMap[pendingRoles[u.id] ?? u.role] || pendingRoles[u.id] || u.role}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(roleLabelMap).map(([roleKey, roleLabel]) => (
                          <SelectItem key={roleKey} value={roleKey}>
                            {roleLabel}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      size="sm"
                      onClick={() => handleApprovePending(u)}
                      disabled={isBusy}
                      className="flex-1 h-9 text-xs font-bold gap-1"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>تایید</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        setRejectError(null);
                        setUserToReject(u);
                      }}
                      disabled={isBusy}
                      className="flex-1 h-9 text-xs font-bold gap-1"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>رد</span>
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      ) : (
        <>
          {/* All Users Desktop Table View (>= md) */}
          <Card className="hidden md:block overflow-hidden border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="text-start">نام و مشخصات کاربر</TableHead>
                  <TableHead className="text-start">شماره تماس</TableHead>
                  <TableHead className="text-start">ایمیل</TableHead>
                  <TableHead className="text-start w-48">نقش کاربری</TableHead>
                  <TableHead className="text-start w-36">سهمیه فروش</TableHead>
                  <TableHead className="text-start w-36">وضعیت دسترسی</TableHead>
                  <TableHead className="text-start w-16">حذف</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => {
                  const isCurrent = u.id === currentUser?.id;
                  const isBusy = updatingUserId === u.id;
                  return (
                    <TableRow key={u.id} className="hover:bg-muted/20">
                      <TableCell className="text-start font-medium">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-black shrink-0">
                            {u.full_name ? u.full_name.charAt(0) : "ک"}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-foreground">
                                {u.full_name || "بدون نام"}
                              </span>
                              {isCurrent && (
                                <Badge variant="accent" className="text-[10px] px-1.5 py-0">
                                  شما
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-start text-xs font-medium text-muted-foreground">
                        {toPersianDigits(u.phone)}
                      </TableCell>
                      <TableCell className="text-start text-xs text-muted-foreground">
                        {u.email || "-"}
                      </TableCell>
                      <TableCell className="text-start">
                        <div className="w-40">
                          <Select
                            value={u.role}
                            onValueChange={(val) => handleRoleChange(u.id, val)}
                            disabled={isCurrent || isBusy}
                          >
                            <SelectTrigger
                              className="h-8 text-xs font-bold"
                              aria-label={`نقش کاربر ${u.full_name}`}
                            >
                              <SelectValue>
                                {roleLabelMap[u.role] || u.role}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {Object.entries(roleLabelMap).map(([roleKey, roleLabel]) => (
                                <SelectItem key={roleKey} value={roleKey}>
                                  {roleLabel}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </TableCell>
                      <TableCell className="text-start">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setQuotaModalUser(u)}
                          className="h-8 text-xs gap-1 font-bold text-muted-foreground hover:text-foreground"
                          title="تنظیم سهمیه فروش ماهانه"
                        >
                          <Target className="h-3.5 w-3.5 text-primary" />
                          <span>
                            {u.monthly_quota ? formatMoney(u.monthly_quota) : "تعیین سهمیه"}
                          </span>
                        </Button>
                      </TableCell>
                      <TableCell className="text-start">
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={u.is_active}
                            onCheckedChange={() => handleStatusToggle(u.id, u.is_active)}
                            disabled={isCurrent || isBusy}
                            aria-label={`وضعیت فعال بودن ${u.full_name}`}
                          />
                          <Badge
                            variant={u.is_active ? "success" : "secondary"}
                            className="text-[10px] font-bold"
                          >
                            {u.is_active ? "فعال" : "غیرفعال"}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell className="text-start">
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={isCurrent || isBusy}
                          onClick={() => {
                            setDeleteError(null);
                            setUserToDelete(u);
                          }}
                          aria-label={`حذف کاربر ${u.full_name}`}
                          title={
                            isCurrent
                              ? "امکان حذف حساب کاربری خودتان وجود ندارد"
                              : "حذف کاربر"
                          }
                          className="h-8 w-8 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>

          {/* All Users Mobile Card View (< md) */}
          <div className="block md:hidden space-y-3">
            {users.map((u) => {
              const isCurrent = u.id === currentUser?.id;
              const isBusy = updatingUserId === u.id;
              return (
                <Card key={u.id} className="p-4 border-border bg-card space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-black shrink-0">
                        {u.full_name ? u.full_name.charAt(0) : "ک"}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-bold text-foreground">
                            {u.full_name || "بدون نام"}
                          </p>
                          {isCurrent && (
                            <Badge variant="accent" className="text-[10px] px-1.5 py-0">
                              شما
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {toPersianDigits(u.phone)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant={u.is_active ? "success" : "secondary"}
                        className="text-[10px] font-bold"
                      >
                        {u.is_active ? "فعال" : "غیرفعال"}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={isCurrent || isBusy}
                        onClick={() => {
                          setDeleteError(null);
                          setUserToDelete(u);
                        }}
                        aria-label={`حذف کاربر ${u.full_name}`}
                        className="h-8 w-8 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {u.email && (
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  )}

                  <div className="pt-2 border-t border-border/60 flex flex-col gap-2.5">
                    <div>
                      <p className="text-[11px] font-bold text-muted-foreground mb-1">
                        نقش کاربری
                      </p>
                      <Select
                        value={u.role}
                        onValueChange={(val) => handleRoleChange(u.id, val)}
                        disabled={isCurrent || isBusy}
                      >
                        <SelectTrigger
                          className="h-9 text-xs font-bold"
                          aria-label={`نقش کاربر ${u.full_name}`}
                        >
                          <SelectValue>
                            {roleLabelMap[u.role] || u.role}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(roleLabelMap).map(([roleKey, roleLabel]) => (
                            <SelectItem key={roleKey} value={roleKey}>
                              {roleLabel}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs font-bold text-foreground">
                        سهمیه فروش ماهانه
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setQuotaModalUser(u)}
                        className="h-8 text-xs gap-1 font-bold"
                      >
                        <Target className="h-3.5 w-3.5 text-primary" />
                        <span>
                          {u.monthly_quota ? formatMoney(u.monthly_quota) : "تعیین نشده"}
                        </span>
                      </Button>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs font-bold text-foreground">
                        دسترسی به سامانه
                      </span>
                      <Switch
                        checked={u.is_active}
                        onCheckedChange={() => handleStatusToggle(u.id, u.is_active)}
                        disabled={isCurrent || isBusy}
                        aria-label={`وضعیت فعال بودن ${u.full_name}`}
                      />
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Server-side Pagination */}
      {!isLoading && usersData.total > 0 && (
        <PaginationFooter
          page={usersData.page}
          totalPages={usersData.total_pages}
          total={usersData.total}
          onPageChange={setPage}
          itemLabel="کاربر"
        />
      )}

      {/* Edit Quota Dialog */}
      {quotaModalUser && (
        <EditUserQuotaDialog
          open={!!quotaModalUser}
          onOpenChange={(open) => !open && setQuotaModalUser(null)}
          userId={quotaModalUser.id}
          userName={quotaModalUser.full_name}
          currentQuota={quotaModalUser.monthly_quota}
          onSuccess={() => {
            queryClient.invalidateQueries({ queryKey: ["admin-users"] });
          }}
        />
      )}

      {/* Create User Dialog (FR-037) */}
      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open) resetCreateForm();
        }}
      >
        <DialogContent className="sm:max-w-[440px] font-vazirmatn text-start" dir="rtl">
          <DialogHeader className="text-start">
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-primary" />
              <span>افزودن کاربر جدید</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              حساب کاربری جدید بلافاصله فعال شده و آماده ورود با شماره موبایل خواهد بود.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateUser} noValidate className="space-y-4">
            {createFormError && (
              <div
                role="alert"
                aria-live="polite"
                className="flex items-center gap-2 p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-bold"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{createFormError}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="new-user-name" className="text-xs font-bold text-foreground">
                نام و نام خانوادگی <span className="text-destructive">*</span>
              </Label>
              <Input
                id="new-user-name"
                value={newFullName}
                onChange={(e) => {
                  setNewFullName(e.target.value);
                  if (createNameError) setCreateNameError(null);
                }}
                placeholder="مثال: علی محمدی"
                className={
                  createNameError ? "border-destructive focus-visible:ring-destructive" : ""
                }
              />
              {createNameError && (
                <p className="text-[11px] font-bold text-destructive">{createNameError}</p>
              )}
            </div>

            <PhoneField
              value={newPhone}
              onChange={(val) => {
                setNewPhone(val);
                if (createPhoneError) setCreatePhoneError(null);
              }}
              error={createPhoneError || undefined}
              required
            />

            <EmailField
              value={newEmail}
              onChange={(val) => {
                setNewEmail(val);
                if (createEmailError) setCreateEmailError(null);
              }}
              error={createEmailError || undefined}
            />

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-foreground">نقش کاربری</Label>
              <Select value={newRole} onValueChange={setNewRole}>
                <SelectTrigger className="text-xs font-bold" aria-label="انتخاب نقش کاربر جدید">
                  <SelectValue>
                    {roleLabelMap[newRole] || newRole}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(roleLabelMap).map(([roleKey, roleLabel]) => (
                    <SelectItem key={roleKey} value={roleKey}>
                      {roleLabel}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <MoneyField
              id="new-user-quota"
              label="سهمیه فروش ماهانه (اختیاری)"
              currencyLabel="تومان"
              value={newQuota}
              onChange={setNewQuota}
              placeholder="مثال: ۵۰,۰۰۰,۰۰۰"
            />

            <DialogFooter className="gap-2 pt-2 border-t border-border/50">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={creating}
              >
                انصراف
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 ms-1.5 animate-spin" />
                    <span>در حال ایجاد...</span>
                  </>
                ) : (
                  <span>ایجاد کاربر</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reject Pending User Confirmation AlertDialog (FR-035) */}
      <AlertDialog
        open={Boolean(userToReject)}
        onOpenChange={(open) => {
          if (!open) {
            setUserToReject(null);
            setRejectError(null);
          }
        }}
      >
        <AlertDialogContent dir="rtl" className="text-start">
          <AlertDialogHeader>
            <AlertDialogTitle>رد درخواست ثبت‌نام کاربر</AlertDialogTitle>
            <AlertDialogDescription>
              آیا از رد و حذف درخواست «{userToReject?.full_name}» ({userToReject?.phone ? toPersianDigits(userToReject.phone) : ""}) اطمینان دارید؟ با رد درخواست، این حساب حذف شده و شماره موبایل آن آزاد می‌شود.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {rejectError && (
            <div
              role="alert"
              aria-live="polite"
              className="flex items-center gap-2 p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-bold"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{rejectError}</span>
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={rejecting}>انصراف</AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              onClick={handleRejectPending}
              disabled={rejecting}
            >
              {rejecting ? "در حال رد..." : "تایید رد و حذف"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete User Confirmation AlertDialog with inline 409 error (FR-036) */}
      <AlertDialog
        open={Boolean(userToDelete)}
        onOpenChange={(open) => {
          if (!open) {
            setUserToDelete(null);
            setDeleteError(null);
          }
        }}
      >
        <AlertDialogContent dir="rtl" className="text-start">
          <AlertDialogHeader>
            <AlertDialogTitle>حذف کاربر</AlertDialogTitle>
            <AlertDialogDescription>
              آیا از حذف حساب کاربری «{userToDelete?.full_name}» اطمینان دارید؟ در صورت داشتن رکوردهای وابسته، ابتدا باید مالکیت آن‌ها را واگذار یا کاربر را غیرفعال کنید.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {deleteError && (
            <div
              role="alert"
              aria-live="polite"
              className="flex items-start gap-2 p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-bold leading-relaxed"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{deleteError}</span>
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>انصراف</AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteUser}
              disabled={deleting}
            >
              {deleting ? "در حال حذف..." : "حذف کاربر"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
