"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  UserCheck,
  TrendingUp,
  BarChart3,
  Calendar,
  CheckCircle2,
  Phone,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { formatMoney, toPersianDigits } from "@/lib/formatters";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function GenerativeLeadCardList({ data }: { data: any }) {
  const router = useRouter();
  const leads = data?.leads || [];

  if (leads.length === 0) {
    return (
      <div className="p-3 rounded-2xl bg-card border border-border text-xs text-muted-foreground text-center">
        هیچ سرنخ فعالی یافت نشد.
      </div>
    );
  }

  return (
    <div className="space-y-2.5 pt-1 w-full font-vazirmatn text-right">
      <div className="flex items-center gap-1.5 text-[11px] font-black text-accent-foreground">
        <Sparkles className="h-3.5 w-3.5" />
        <span>پیشنهاد هوشمند سرنخ‌ها (Generative UI):</span>
      </div>

      <div className="space-y-2">
        {leads.map((lead: any) => (
          <div
            key={lead.id}
            className="p-3 rounded-2xl bg-card border border-border flex items-center justify-between gap-3 shadow-sm select-none"
          >
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-xs text-foreground">
                  {lead.full_name}
                </span>
                <Badge variant="secondary" className="text-[10px]">
                  {lead.source}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground" dir="ltr">
                {toPersianDigits(lead.phone)}
              </p>
            </div>

            <Button
              size="sm"
              variant="accent"
              onClick={() => {
                router.push("/leads");
              }}
              className="h-7 px-2.5 text-[10px] gap-1"
            >
              <span>مشاهده و تبدیل</span>
              <ArrowRight className="h-3 w-3" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function GenerativeMetricWidget({ data }: { data: any }) {
  return (
    <div className="p-4 rounded-2xl bg-card border border-border space-y-3 w-full font-vazirmatn text-right shadow-sm">
      <div className="flex items-center gap-2 text-xs font-black text-foreground">
        <TrendingUp className="h-4 w-4 text-success" />
        <span>شاخص‌های زنده پایپ‌لاین (Generative UI):</span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="p-2.5 rounded-xl bg-muted/40 border border-border/60">
          <span className="text-[10px] text-muted-foreground block">
            فروش محقق شده
          </span>
          <span className="text-sm font-black text-foreground">
            {formatMoney(data?.won_revenue || 0)}
          </span>
        </div>

        <div className="p-2.5 rounded-xl bg-muted/40 border border-border/60">
          <span className="text-[10px] text-muted-foreground block">
            ارزش کل پایپ‌لاین
          </span>
          <span className="text-sm font-black text-foreground">
            {formatMoney(data?.pipeline_value || 0)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function GenerativeActionCard({ data }: { data: any }) {
  return (
    <div className="p-3.5 rounded-2xl bg-success/10 border border-success/20 space-y-2 w-full font-vazirmatn text-right">
      <div className="flex items-center gap-1.5 text-xs font-black text-success">
        <CheckCircle2 className="h-4 w-4" />
        <span>وظیفه کاری با موفقیت ثبت شد</span>
      </div>
      <p className="text-xs font-bold text-foreground">{data?.title}</p>
      <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
        <Calendar className="h-3 w-3" />
        <span>موعد انجام: ۲۴ ساعت آینده</span>
      </div>
    </div>
  );
}
