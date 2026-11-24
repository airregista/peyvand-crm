"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  User,
  Phone,
  Mail,
  Building,
  CheckCircle2,
  Clock,
  ArrowLeft,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CustomerSummaryCardProps } from "./types";
import { formatMoney, toPersianDigits } from "@/lib/formatters";

export function CustomerSummaryCard({
  data,
  onViewCustomerDossier,
}: CustomerSummaryCardProps) {
  const router = useRouter();
  const acts = data?.recent_activities || [];

  return (
    <Card className="w-full font-vazirmatn text-right border-border bg-card shadow-sm" dir="rtl">
      <CardHeader className="p-3.5 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
            <User className="h-4 w-4 text-primary" />
            <span>پرونده ۳۶۰ درجه مشتری: {data?.full_name}</span>
          </div>
          {data?.company_name && (
            <Badge variant="outline" className="text-[10px] font-semibold gap-1">
              <Building className="h-3 w-3" />
              <span>{data.company_name}</span>
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-3.5 pt-1 space-y-3">
        {/* Contact info row */}
        <div className="flex items-center gap-3 text-[11px] text-muted-foreground flex-wrap">
          <div className="flex items-center gap-1" dir="ltr">
            <Phone className="h-3 w-3" />
            <span>{toPersianDigits(data?.phone || "")}</span>
          </div>
          {data?.email && (
            <div className="flex items-center gap-1" dir="ltr">
              <Mail className="h-3 w-3" />
              <span>{data.email}</span>
            </div>
          )}
        </div>

        {/* Financial & Deal Summary */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded-xl bg-muted/30 border border-border/60">
            <span className="text-[10px] text-muted-foreground block">مجموع معاملات:</span>
            <span className="font-extrabold text-foreground">{formatMoney(data?.total_deal_value || 0)}</span>
          </div>
          <div className="p-2 rounded-xl bg-muted/30 border border-border/60">
            <span className="text-[10px] text-muted-foreground block">معاملات فعال:</span>
            <span className="font-extrabold text-foreground">{toPersianDigits(data?.active_deals_count || 0)} معامله</span>
          </div>
        </div>

        {/* Recent Activities */}
        {acts.length > 0 && (
          <div className="space-y-1.5 pt-1 border-t border-border/40">
            <span className="text-[10px] font-bold text-muted-foreground block">فعالیت‌های اخیر:</span>
            {acts.slice(0, 3).map((act, idx) => (
              <div key={idx} className="flex items-center justify-between text-[11px] text-muted-foreground">
                <div className="flex items-center gap-1.5 truncate">
                  <CheckCircle2 className={`h-3 w-3 ${act.is_done ? "text-emerald-500" : "text-muted-foreground/60"}`} />
                  <span className="truncate">{act.title}</span>
                </div>
                {act.date && <span>{toPersianDigits(act.date.substring(0, 10))}</span>}
              </div>
            ))}
          </div>
        )}

        {/* Action Button */}
        <div className="pt-1 flex justify-end">
          <Button
            size="sm"
            variant="default"
            onClick={() => {
              if (onViewCustomerDossier) {
                onViewCustomerDossier(data.customer_id);
              } else {
                router.push(`/customers`);
              }
            }}
            className="h-8 px-3 text-xs gap-1 font-medium"
          >
            <span>مشاهده پرونده کامل مشتری</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
