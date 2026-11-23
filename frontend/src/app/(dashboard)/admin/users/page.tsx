"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Users,
  Search,
  Shield,
  ShieldCheck,
  UserCheck,
  UserX,
  AlertCircle,
  RefreshCw,
  Target,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, getApiErrorMessage } from "@/lib/api";
import { toPersianDigits, formatMoney } from "@/lib/formatters";
import { roleLabelMap } from "@/lib/label-maps";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { EditUserQuotaDialog } from "@/components/analytics/edit-user-quota-dialog";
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

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const isAdmin = currentUser?.role === "admin";

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [quotaModalUser, setQuotaModalUser] = useState<AdminUser | null>(null);

  const {
    data: users = [],
    isLoading,
    isRefetching,
    refetch,
  } = useQuery<AdminUser[]>({
    queryKey: ["admin-users"],
    queryFn: () => apiFetch<AdminUser[]>("/auth/users"),
    enabled: isAdmin,
  });

  // Guard: if user is not admin, show uniform access-restricted view
  if (!isAdmin) {
    return (
      <AccessRestrictedView description="بخش مدیریت کاربران و سطوح دسترسی منحصراً در اختیار مدیر ارشد سیستم است." />
    );
  }

  const handleRoleChange = async (userId: string, newRole: string) => {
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
        body: JSON.stringify({ role: newRole }),
      });
      queryClient.setQueryData<AdminUser[]>(["admin-users"], (old) => {
        if (!old) return old;
        return old.map((u) => (u.id === userId ? { ...u, role: newRole } : u));
      });
      toast({
        title: "نقش کاربر با موفقیت تغییر یافت",
        description: `نقش جدید: ${roleLabelMap[newRole] || newRole}`,
        variant: "success",
      });
    } catch (err: any) {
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
      queryClient.setQueryData<AdminUser[]>(["admin-users"], (old) => {
        if (!old) return old;
        return old.map((u) =>
          u.id === userId ? { ...u, is_active: nextStatus } : u
        );
      });
      toast({
        title: nextStatus ? "حساب کاربر فعال شد" : "حساب کاربر غیرفعال شد",
        description: nextStatus
          ? "کاربر اکنون مجاز به ورود به سامانه است"
          : "دسترسی کاربر به سامانه مسدود گردید",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در تغییر وضعیت دسترسی",
        description: getApiErrorMessage(err, "امکان تغییر وضعیت وجود ندارد"),
        variant: "destructive",
      });
    } finally {
      setUpdatingUserId(null);
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      !searchQuery.trim() ||
      (u.full_name && u.full_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (u.phone && u.phone.includes(searchQuery)) ||
      (u.email && u.email.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesRole = roleFilter === "all" || u.role === roleFilter;

    return matchesSearch && matchesRole;
  });

  const activeCount = users.filter((u) => u.is_active).length;
  const inactiveCount = users.filter((u) => !u.is_active).length;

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
            مشاهده، تعیین نقش‌های سازمانی (RBAC) و کنترل دسترسی فعال/غیرفعال کاربران سامانه
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1.5 py-1 px-3 text-xs font-bold">
            <UserCheck className="h-3.5 w-3.5 text-success" />
            <span>{toPersianDigits(activeCount)} فعال</span>
          </Badge>
          {inactiveCount > 0 && (
            <Badge variant="secondary" className="gap-1.5 py-1 px-3 text-xs font-bold">
              <UserX className="h-3.5 w-3.5 text-muted-foreground" />
              <span>{toPersianDigits(inactiveCount)} غیرفعال</span>
            </Badge>
          )}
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
              <SelectTrigger className="text-xs">
                <SelectValue placeholder="فیلتر بر اساس نقش" />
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
        </div>
      </Card>

      {/* Content Area */}
      {isLoading ? (
        <Card className="p-12 text-center text-xs text-muted-foreground">
          در حال بارگذاری لیست کاربران...
        </Card>
      ) : filteredUsers.length === 0 ? (
        <Card className="p-12 text-center space-y-3 border-dashed">
          <Users className="mx-auto h-10 w-10 text-muted-foreground opacity-40" />
          <p className="text-xs font-bold text-muted-foreground">
            هیچ کاربری با مشخصات وارد شده یافت نشد.
          </p>
        </Card>
      ) : (
        <>
          {/* Desktop Table View (>= md) */}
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
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map((u) => {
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
                            <SelectTrigger className="h-8 text-xs font-bold">
                              <SelectValue />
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
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>

          {/* Mobile Card View (< md) */}
          <div className="block md:hidden space-y-3">
            {filteredUsers.map((u) => {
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

                    <Badge
                      variant={u.is_active ? "success" : "secondary"}
                      className="text-[10px] font-bold"
                    >
                      {u.is_active ? "فعال" : "غیرفعال"}
                    </Badge>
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
                        <SelectTrigger className="h-9 text-xs font-bold">
                          <SelectValue />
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

      {quotaModalUser && (
        <EditUserQuotaDialog
          open={!!quotaModalUser}
          onOpenChange={(open) => !open && setQuotaModalUser(null)}
          userId={quotaModalUser.id}
          userName={quotaModalUser.full_name}
          currentQuota={quotaModalUser.monthly_quota}
          onSuccess={(newQuota) => {
            queryClient.setQueryData<AdminUser[]>(["admin-users"], (old) => {
              if (!old) return old;
              return old.map((u) =>
                u.id === quotaModalUser.id ? { ...u, monthly_quota: newQuota } : u
              );
            });
          }}
        />
      )}
    </div>
  );
}
