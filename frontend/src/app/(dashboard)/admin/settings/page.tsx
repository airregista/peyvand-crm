"use client";

import React from "react";
import { Settings, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { AccessRestrictedView } from "@/components/shared/access-restricted-view";
import { CompanySettingsCard } from "@/components/settings/company-settings-card";

export default function AdminSettingsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  if (!isAdmin) {
    return (
      <AccessRestrictedView description="تنظیمات سراسری سیستم منحصراً در اختیار مدیر ارشد سیستم است." />
    );
  }

  return (
    <div className="space-y-6 font-vazirmatn select-none">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-foreground tracking-tight flex items-center gap-2">
            <Settings className="h-6 w-6 text-primary" />
            <span>تنظیمات عمومی سامانه</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            پیکربندی پارامترهای سراسری سیستم، سهمیه‌های پایه فروش و سیاست‌های عملکردی
          </p>
        </div>
      </div>

      {/* Main Settings Sections */}
      <div className="space-y-6">
        <CompanySettingsCard />
      </div>
    </div>
  );
}
