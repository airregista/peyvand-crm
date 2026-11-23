"use client";

import React, { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MoneyField } from "@/components/shared/money-field";
import { apiFetch, getApiErrorMessage } from "@/lib/api";
import { formatJalaliDate, formatMoney } from "@/lib/formatters";
import { useToast } from "@/lib/use-toast";
import { Building2, Save, Loader2, CheckCircle2 } from "lucide-react";

interface SystemSettingItem {
  key: string;
  value: {
    amount?: number;
    currency?: string;
    [k: string]: any;
  };
  description?: string;
  updated_at?: string;
}

export function CompanySettingsCard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [quotaAmount, setQuotaAmount] = useState<number>(50000000);
  const [isSaving, setIsSaving] = useState(false);

  const { data: settings = [], isLoading, refetch } = useQuery<SystemSettingItem[]>({
    queryKey: ["system-settings"],
    queryFn: () => apiFetch<SystemSettingItem[]>("/admin/settings"),
  });

  const quotaSetting = settings.find((s) => s.key === "default_monthly_quota");

  useEffect(() => {
    if (quotaSetting?.value?.amount) {
      setQuotaAmount(Number(quotaSetting.value.amount));
    }
  }, [quotaSetting]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quotaAmount <= 0) {
      toast({
        title: "مبلغ نامعتبر",
        description: "سهمیه پیش‌فرض فروش باید بزرگتر از صفر باشد.",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    try {
      await apiFetch(`/admin/settings/default_monthly_quota`, {
        method: "PUT",
        body: JSON.stringify({
          value: {
            amount: quotaAmount,
            currency: "toman",
          },
          description: "سهمیه پیش‌فرض فروش ماهانه کارشناسان به تومان",
        }),
      });

      toast({
        title: "تنظیمات ذخیره شد",
        description: "سهمیه پیش‌فرض شرکت با موفقیت به‌روزرسانی گردید.",
        variant: "success",
      });

      queryClient.invalidateQueries({ queryKey: ["system-settings"] });
      queryClient.invalidateQueries({ queryKey: ["reporting-personal-target"] });
      refetch();
    } catch (err) {
      toast({
        title: "خطا در ذخیره تنظیمات",
        description: getApiErrorMessage(err, "امکان ذخیره تنظیمات سهمیه وجود ندارد."),
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="border-border bg-card font-vazirmatn">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <CardTitle className="text-base sm:text-lg font-bold text-foreground">
              سهمیه پیش‌فرض فروش ماهانه شرکت
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              مبنای محاسبه تارگت کارشناسانی که سهمیه اختصاصی برای آنها تعیین نشده است
            </CardDescription>
          </div>
        </div>

        {quotaSetting?.updated_at && (
          <Badge variant="outline" className="text-[11px] gap-1 self-start sm:self-auto">
            <CheckCircle2 className="h-3 w-3 text-success" />
            <span>آخرین بروزرسانی: {formatJalaliDate(quotaSetting.updated_at, { includeTime: true })}</span>
          </Badge>
        )}
      </CardHeader>

      <CardContent className="pt-2">
        {isLoading ? (
          <div className="py-8 text-center text-xs text-muted-foreground">
            در حال بارگذاری تنظیمات سیستمی...
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-5 max-w-lg">
            <MoneyField
              id="default-quota-field"
              label="مبلغ سهمیه پیش‌فرض شرکت"
              currencyLabel="تومان"
              value={quotaAmount}
              onChange={setQuotaAmount}
              placeholder="مثال: ۵۰,۰۰۰,۰۰۰"
              required
              disabled={isSaving}
            />

            <div className="p-3 rounded-xl bg-muted/40 border border-border/50 text-xs text-muted-foreground space-y-1">
              <span className="font-bold text-foreground block">راهنمای اعمال سهمیه:</span>
              <p>
                هنگامی که کارشناس جدیدی به سیستم اضافه می‌شود یا در صورتی که مدیر برای کارشناس سهمیه
                اختصاصی مشخص نکرده باشد، این مقدار مبنای گیج پیشرفت هدف فروش فردی قرار می‌گیرد.
              </p>
            </div>

            <Button
              type="submit"
              size="sm"
              disabled={isSaving || quotaAmount <= 0}
              className="gap-1.5 font-bold"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>ذخیره تنظیمات سهمیه</span>
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
