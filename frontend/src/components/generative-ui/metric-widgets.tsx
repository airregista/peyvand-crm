"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  TrendingUp,
  BarChart3,
  Briefcase,
  DollarSign,
  ArrowLeft,
  Layers,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PipelineMetricProps, DealPipelineCardProps, DealItem } from "./types";
import { formatMoney, toPersianDigits } from "@/lib/formatters";

export function PipelineMetricWidget({ data, onViewPipeline }: PipelineMetricProps) {
  const router = useRouter();
  const wonRev = data?.won_revenue ?? 0;
  const pipeVal = data?.pipeline_value ?? 0;

  const handleOpenPipeline = () => {
    if (onViewPipeline) {
      onViewPipeline();
    } else {
      router.push("/pipeline");
    }
  };

  return (
    <Card className="w-full font-vazirmatn text-right border-border bg-card shadow-sm" dir="rtl">
      <CardHeader className="p-3.5 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
            <TrendingUp className="h-4 w-4 text-emerald-500" />
            <span>شاخص‌های زنده مالی و پایپ‌لاین فروش</span>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={handleOpenPipeline}
            className="h-6 px-2 text-[10px] gap-1 font-medium text-muted-foreground hover:text-foreground"
          >
            <span>مشاهده پایپ‌لاین</span>
            <ArrowLeft className="h-3 w-3" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-3.5 pt-1 space-y-3">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div
            onClick={handleOpenPipeline}
            className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 cursor-pointer hover:bg-emerald-500/15 transition-colors"
          >
            <span className="text-[10px] text-muted-foreground block">
              فروش محقق شده
            </span>
            <span className="text-sm font-black text-foreground">
              {formatMoney(wonRev)}
            </span>
          </div>

          <div
            onClick={handleOpenPipeline}
            className="p-2.5 rounded-xl bg-accent/10 border border-accent/20 cursor-pointer hover:bg-accent/15 transition-colors"
          >
            <span className="text-[10px] text-muted-foreground block">
              ارزش کل پایپ‌لاین
            </span>
            <span className="text-sm font-black text-foreground">
              {formatMoney(pipeVal)}
            </span>
          </div>
        </div>

        {data?.note && (
          <p className="text-[11px] text-muted-foreground italic">
            {data.note}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function DealPipelineCard({ data, onViewDeal, onUpdateDealStage }: DealPipelineCardProps) {
  const router = useRouter();
  const deals = data?.deals || [];
  const stageName = data?.stage_name_fa || "پایپ‌لاین معاملات";
  const totalVal = data?.total_stage_value || 0;

  return (
    <Card className="w-full font-vazirmatn text-right border-border bg-card shadow-sm" dir="rtl">
      <CardHeader className="p-3.5 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
            <Briefcase className="h-4 w-4 text-primary" />
            <span>مرحله: {stageName}</span>
          </div>
          <Badge variant="secondary" className="text-[10px] font-semibold">
            {toPersianDigits(deals.length)} معامله
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-3.5 pt-1 space-y-2">
        <div className="p-2.5 rounded-xl bg-muted/30 border border-border/60 flex items-center justify-between text-xs">
          <span className="text-muted-foreground text-[11px]">مجموع ارزش مرحله:</span>
          <span className="font-extrabold text-foreground">{formatMoney(totalVal)}</span>
        </div>

        {deals.map((deal: DealItem) => (
          <Card
            key={deal.id}
            className="p-3 rounded-2xl bg-muted/15 border border-border/60 flex items-center justify-between gap-2 shadow-none transition-colors hover:bg-muted/30"
          >
            <div className="space-y-1 overflow-hidden flex-1 min-w-0">
              <span className="font-bold text-xs text-foreground block truncate">
                {deal.title}
              </span>
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <span className="font-medium text-foreground">{formatMoney(deal.value)}</span>
                {deal.company_name && <span className="truncate">• {deal.company_name}</span>}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onUpdateDealStage && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onUpdateDealStage(deal.id, deal.title)}
                  className="h-7 px-2 text-[10px] gap-1 font-medium bg-secondary/80 hover:bg-secondary text-secondary-foreground"
                  title="انتقال مرحله با هوش مصنوعی"
                >
                  <Sparkles className="h-3 w-3 text-primary" />
                  <span>انتقال مرحله</span>
                </Button>
              )}

              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (onViewDeal) {
                    onViewDeal(deal.id);
                  } else {
                    router.push("/pipeline");
                  }
                }}
                className="h-7 px-2 text-[10px] gap-1 font-medium"
                title="مشاهده معامله در پایپ‌لاین"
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
