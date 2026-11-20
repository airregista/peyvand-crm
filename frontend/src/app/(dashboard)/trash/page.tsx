"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Trash2,
  RotateCcw,
  AlertTriangle,
  User,
  Users,
  Briefcase,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { toPersianDigits } from "@/lib/formatters";
import { useToast } from "@/lib/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function TrashPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const isManagerOrAdmin =
    user?.role === "admin" || user?.role === "sales_manager";

  const [purgeTarget, setPurgeTarget] = useState<{
    entityType: string;
    itemId: string;
    title?: string;
  } | null>(null);

  const { data: trashPage, isLoading, refetch } = useQuery({
    queryKey: ["trash-items"],
    queryFn: () => apiFetch<any>("/trash"),
    enabled: isManagerOrAdmin,
  });

  const trashItems = trashPage?.items ?? [];

  const handleRestore = async (entityType: string, itemId: string) => {
    try {
      await apiFetch(`/trash/${entityType}/${itemId}/restore`, {
        method: "POST",
      });
      refetch();
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      queryClient.invalidateQueries({ queryKey: ["pipeline-board"] });
      toast({
        title: "رکورد با موفقیت بازیابی شد",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در بازیابی رکورد",
        description: err.detail || "مشکلی پیش آمد",
        variant: "destructive",
      });
    }
  };

  const handlePurge = async () => {
    if (!purgeTarget) return;
    const { entityType, itemId } = purgeTarget;

    try {
      await apiFetch(`/trash/${entityType}/${itemId}/purge`, {
        method: "DELETE",
      });
      setPurgeTarget(null);
      refetch();
      toast({
        title: "رکورد برای همیشه پاکسازی شد",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در حذف قطعی",
        description: err.detail || "تنها ادمین مجاز به حذف دائمی است",
        variant: "destructive",
      });
    }
  };

  const entityTypeMeta: Record<string, { label: string; icon: any }> = {
    customer: { label: "مشتری / مخاطب", icon: Users },
    lead: { label: "سرنخ فروش", icon: User },
    deal: { label: "معامله پایپ‌لاین", icon: Briefcase },
  };

  return (
    <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-black text-foreground tracking-tight">
              سطل بازیافت و مدیریت رکوردهای حذف‌شده
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              بازیابی اطلاعات حذف‌شده به صورت نرم (Soft Delete) یا پاکسازی قطعی از دیتابیس
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full bg-accent text-accent-foreground px-3 py-1 text-xs font-black">
              نگهداری ۳۰ روزه
            </span>
          </div>
        </div>

        {!isManagerOrAdmin ? (
          <div className="p-8 rounded-3xl border border-border bg-card text-center space-y-2">
            <p className="text-xs font-bold text-muted-foreground">
              دسترسی به سطل بازیافت نیازمند سطح مدیریت فروش یا مدیر سیستم است.
            </p>
          </div>
        ) : isLoading ? (
          <div className="text-center py-20 text-xs text-muted-foreground">
            در حال بارگذاری سطل بازیافت...
          </div>
        ) : trashItems?.length === 0 ? (
          <div className="text-center py-16 rounded-3xl border border-dashed border-border bg-card/40 space-y-3">
            <Trash2 className="mx-auto h-10 w-10 text-muted-foreground opacity-40" />
            <p className="text-xs font-bold text-muted-foreground">
              سطل بازیافت خالی است. هیچ رکوردی حذف نشده است.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {trashItems?.map((item: any) => {
              const meta = entityTypeMeta[item.entity_type] || {
                label: item.entity_type,
                icon: Trash2,
              };
              const Icon = meta.icon;

              return (
                <div
                  key={item.id}
                  className="p-5 rounded-3xl border border-border bg-card space-y-3 shadow-sm select-none"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="text-xs font-black text-foreground">
                          {item.title}
                        </h3>
                        <span className="text-[10px] text-muted-foreground">
                          {meta.label}
                        </span>
                      </div>
                    </div>

                    <Badge variant="secondary" className="text-[10px]">
                      حذف شده
                    </Badge>
                  </div>

                  <p className="text-xs text-muted-foreground bg-muted/40 p-2.5 rounded-xl">
                    {item.detail}
                  </p>

                  <div className="pt-2 border-t border-border/50 flex items-center justify-between">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleRestore(item.entity_type, item.id)}
                      className="gap-1.5 text-[11px] h-8"
                    >
                      <RotateCcw className="h-3.5 w-3.5 text-emerald-600" />
                      <span>بازیابی مجدد</span>
                    </Button>

                    {user?.role === "admin" && (
                      <button
                        onClick={() =>
                          setPurgeTarget({
                            entityType: item.entity_type,
                            itemId: item.id,
                            title: item.title,
                          })
                        }
                        className="text-[11px] font-bold text-destructive hover:underline"
                      >
                        حذف دائمی
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Purge Confirmation Alert Dialog */}
        <AlertDialog
          open={!!purgeTarget}
          onOpenChange={(open) => {
            if (!open) setPurgeTarget(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>حذف قطعی و غیرقابل بازگشت رکورد</AlertDialogTitle>
              <AlertDialogDescription>
                هشدار: این عملیات غیرقابل بازگشت است و رکورد «{purgeTarget?.title}» برای همیشه از پایگاه‌داده پاک خواهد شد. آیا ادامه می‌دهید؟
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>انصراف</AlertDialogCancel>
              <AlertDialogAction onClick={handlePurge}>
                حذف قطعی از سیستم
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
  );
}
