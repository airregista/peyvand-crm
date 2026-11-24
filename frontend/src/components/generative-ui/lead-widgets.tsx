"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  User,
  Phone,
  Building,
  ArrowLeft,
  Sparkles,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LeadCardProps, LeadItem } from "./types";
import { toPersianDigits } from "@/lib/formatters";

function getPriorityVariant(priority: string) {
  const p = (priority || "").toUpperCase();
  if (p === "HIGH") return "destructive" as const;
  if (p === "MEDIUM") return "default" as const;
  return "secondary" as const;
}

export function LeadCardList({ data, onConvertLead, onViewLead }: LeadCardProps) {
  const router = useRouter();
  const leads = data?.leads || [];

  if (leads.length === 0) {
    return (
      <Card className="w-full font-vazirmatn text-right border-border/80 bg-card/60 shadow-sm" dir="rtl">
        <CardContent className="p-4 flex flex-col items-center justify-center text-center space-y-2">
          <Users className="h-8 w-8 text-muted-foreground/60" />
          <span className="text-xs font-medium text-muted-foreground">
            هیچ سرنخ فعالی یافت نشد.
          </span>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full font-vazirmatn text-right border-border bg-card shadow-sm" dir="rtl">
      <CardHeader className="p-3.5 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
            <Sparkles className="h-4 w-4 text-primary" />
            <span>پیشنهاد و فهرست سرنخ‌های فروش</span>
          </div>
          <Badge variant="secondary" className="text-[10px] font-semibold">
            {toPersianDigits(leads.length)} سرنخ
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-3.5 pt-1 space-y-2">
        {leads.map((lead: LeadItem) => (
          <Card
            key={lead.id}
            className="p-3 rounded-2xl bg-muted/20 border border-border/60 flex items-center justify-between gap-3 shadow-none transition-colors hover:bg-muted/40"
          >
            <div className="space-y-1 overflow-hidden">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-xs text-foreground">
                  {lead.full_name}
                </span>
                {lead.company_name && (
                  <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Building className="h-3 w-3" />
                    <span>{lead.company_name}</span>
                  </div>
                )}
                <Badge variant={getPriorityVariant(lead.priority)} className="text-[10px] py-0 px-1.5">
                  {lead.priority === "HIGH" ? "فوری" : lead.priority === "MEDIUM" ? "متوسط" : "عادی"}
                </Badge>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground" dir="ltr">
                <Phone className="h-3 w-3" />
                <span>{toPersianDigits(lead.phone)}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onConvertLead && (
                <Button
                  size="sm"
                  variant="default"
                  onClick={() => onConvertLead(lead.id, lead.full_name)}
                  className="h-7 px-2 text-[10px] gap-1 font-bold"
                  title="تبدیل سرنخ با دستیار هوشمند"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>تبدیل</span>
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (onViewLead) {
                    onViewLead(lead.id);
                  } else {
                    router.push("/leads");
                  }
                }}
                className="h-7 px-2 text-[10px] gap-1 font-medium"
                title="مشاهده در صفحه سرنخ‌ها"
              >
                <span>مشاهده</span>
                <ArrowLeft className="h-3 w-3" />
              </Button>
            </div>
          </Card>
        ))}
      </CardContent>
    </Card>
  );
}

export function LeadBatchCard({ data, onConvertLead, onViewLead }: LeadCardProps) {
  return <LeadCardList data={data} onConvertLead={onConvertLead} onViewLead={onViewLead} />;
}
