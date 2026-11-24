"use client";

import React from "react";
import { Lock, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AccessRestrictedCardProps } from "./types";

export function AccessRestrictedCard({ data }: AccessRestrictedCardProps) {
  const reasonText =
    data?.reason ||
    "مشاهده این گزارش مالی نیازمند سطح دسترسی مدیر فروش یا مدیر ارشد سامانه است.";

  return (
    <Card
      className="w-full font-vazirmatn text-right border-destructive/40 bg-destructive/5 shadow-sm"
      dir="rtl"
    >
      <CardHeader className="p-3.5 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-destructive">
            <Lock className="h-4 w-4" />
            <span>عدم دسترسی به داده‌های مالی محرمانه</span>
          </div>
          <Badge variant="destructive" className="text-[10px] gap-1 px-1.5 py-0 font-medium">
            <ShieldAlert className="h-3 w-3" />
            <span>سطح دسترسی ناکافی</span>
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-3.5 pt-1 space-y-2">
        <p className="text-xs text-foreground/90 leading-relaxed">{reasonText}</p>

        <div className="p-2.5 rounded-lg bg-background/80 border border-border/60 text-[11px] text-muted-foreground flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <span>نقش کاربری شما:</span>
            <span className="font-bold text-foreground">کارشناس فروش (sales_agent)</span>
          </div>
          <div className="flex items-center justify-between">
            <span>نقش مورد نیاز:</span>
            <span className="font-bold text-destructive">مدیر فروش یا مدیر ارشد (sales_manager / admin)</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
