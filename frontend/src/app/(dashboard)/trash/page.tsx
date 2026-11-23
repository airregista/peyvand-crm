"use client";

import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Trash2,
  RotateCcw,
  User,
  Users,
  Briefcase,
  Building2,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { toPersianDigits } from "@/lib/formatters";
import { TrashItem } from "@/lib/types";
import { useToast } from "@/lib/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { AccessRestrictedView } from "@/components/shared/access-restricted-view";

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
  const [selectedTab, setSelectedTab] = useState<string>("all");

  const { data: trashPage, isLoading, refetch } = useQuery<{ items: TrashItem[] }>({
    queryKey: ["trash-items"],
    queryFn: () => apiFetch<{ items: TrashItem[] }>("/trash"),
    enabled: isManagerOrAdmin,
  });

  const trashItems: TrashItem[] = trashPage?.items ?? [];

  const dealsCount = trashItems.filter((i) => i.entity_type === "deal").length;
  const customersCount = trashItems.filter((i) => i.entity_type === "customer").length;
  const leadsCount = trashItems.filter((i) => i.entity_type === "lead").length;
  const companiesCount = trashItems.filter((i) => i.entity_type === "company").length;

  const filteredItems: TrashItem[] =
    selectedTab === "all"
      ? trashItems
      : trashItems.filter((item) => item.entity_type === selectedTab);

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

  const entityTypeMeta: Record<string, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
    customer: { label: "مشتری / مخاطب", icon: Users },
    lead: { label: "سرنخ فروش", icon: User },
    deal: { label: "معامله پایپ‌لاین", icon: Briefcase },
    company: { label: "شرکت / سازمان", icon: Building2 },
  };

  if (!isManagerOrAdmin) {
    return (
      <AccessRestrictedView description="دسترسی به سطل بازیافت نیازمند سطح مدیریت فروش یا مدیر سیستم است." />
    );
  }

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
          <Badge variant="accent" className="text-xs font-black px-3 py-1">
            نگهداری ۳۰ روزه
          </Badge>
        </div>
      </div>

      {/* Entity Filter Tabs */}
      {!isLoading && trashItems.length > 0 && (
        <Tabs value={selectedTab} onValueChange={setSelectedTab} className="w-full">
          <TabsList className="bg-muted/60 p-1 rounded-2xl h-11 inline-flex">
            <TabsTrigger
              value="all"
              className="rounded-xl px-3.5 py-1.5 text-xs font-bold gap-1.5 data-[state=active]:bg-background data-[state=active]:text-foreground"
            >
              <span>همه</span>
              <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded-full font-black">
                {toPersianDigits(trashItems.length)}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="deal"
              className="rounded-xl px-3.5 py-1.5 text-xs font-bold gap-1.5 data-[state=active]:bg-background data-[state=active]:text-foreground"
            >
              <span>معاملات</span>
              <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded-full font-black">
                {toPersianDigits(dealsCount)}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="customer"
              className="rounded-xl px-3.5 py-1.5 text-xs font-bold gap-1.5 data-[state=active]:bg-background data-[state=active]:text-foreground"
            >
              <span>مشتریان</span>
              <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded-full font-black">
                {toPersianDigits(customersCount)}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="lead"
              className="rounded-xl px-3.5 py-1.5 text-xs font-bold gap-1.5 data-[state=active]:bg-background data-[state=active]:text-foreground"
            >
              <span>سرنخ‌ها</span>
              <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded-full font-black">
                {toPersianDigits(leadsCount)}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="company"
              className="rounded-xl px-3.5 py-1.5 text-xs font-bold gap-1.5 data-[state=active]:bg-background data-[state=active]:text-foreground"
            >
              <span>شرکت‌ها</span>
              <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded-full font-black">
                {toPersianDigits(companiesCount)}
              </span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      )}

      {isLoading ? (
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
      ) : filteredItems?.length === 0 ? (
        <div className="text-center py-16 rounded-3xl border border-dashed border-border bg-card/40 space-y-3">
          <Trash2 className="mx-auto h-10 w-10 text-muted-foreground opacity-40" />
          <p className="text-xs font-bold text-muted-foreground">
            هیچ رکوردی در دسته‌بندی انتخاب‌شده یافت نشد.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems?.map((item: TrashItem) => {
            const meta = entityTypeMeta[item.entity_type] || {
              label: item.entity_type,
              icon: Trash2,
            };
            const Icon = meta.icon;

            return (
              <Card
                key={item.id}
                className="p-5 space-y-3 shadow-sm select-none"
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

                  <Badge variant="destructive" className="text-[10px]">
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
                    className="gap-1.5 text-[11px] h-8 min-h-[32px] rounded-xl"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-success" />
                    <span>بازیابی مجدد</span>
                  </Button>

                  {user?.role === "admin" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setPurgeTarget({
                          entityType: item.entity_type,
                          itemId: item.id,
                          title: item.title,
                        })
                      }
                      className="text-[11px] font-bold text-destructive hover:text-destructive hover:bg-destructive/10 h-8 min-h-[32px] rounded-xl"
                    >
                      حذف دائمی
                    </Button>
                  )}
                </div>
              </Card>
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
            <AlertDialogAction
              onClick={handlePurge}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              حذف قطعی از سیستم
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
