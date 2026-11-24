"use client";

import React from "react";
import {
  Lightbulb,
  Sparkles,
  Clock,
  ArrowLeft,
  AlertTriangle,
} from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RecommendationCardProps } from "./types";

function getSeverityDetails(severity: string) {
  const s = (severity || "").toUpperCase();
  if (s === "WARNING") {
    return {
      label: "هشدار اقدام",
      badgeVariant: "destructive" as const,
      borderClass: "border-amber-500/40 bg-amber-500/5",
      headerIcon: AlertTriangle,
      iconClass: "text-amber-600 dark:text-amber-400",
    };
  }
  if (s === "OPPORTUNITY") {
    return {
      label: "فرصت فروش",
      badgeVariant: "default" as const,
      borderClass: "border-primary/40 bg-primary/5",
      headerIcon: Sparkles,
      iconClass: "text-primary",
    };
  }
  return {
    label: "پیشنهاد هوشمند",
    badgeVariant: "secondary" as const,
    borderClass: "border-border bg-card",
    headerIcon: Lightbulb,
    iconClass: "text-accent-foreground",
  };
}

export function RecommendationCard({
  data,
  onActionClick,
}: RecommendationCardProps) {
  const severityInfo = getSeverityDetails(data?.severity || "INFO");
  const HeaderIcon = severityInfo.headerIcon;
  const actionText = data?.action_label || (data?.action_prompt ? "پیگیری این اقدام" : null);

  const handleClick = () => {
    if (onActionClick && (data?.action_prompt || data?.action_label)) {
      onActionClick(data.action_prompt || data.action_label || "");
    }
  };

  return (
    <Card
      className={`w-full font-vazirmatn text-right shadow-sm ${severityInfo.borderClass}`}
      dir="rtl"
    >
      <CardHeader className="p-3.5 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
            <HeaderIcon className={`h-4 w-4 shrink-0 ${severityInfo.iconClass}`} />
            <span>توصیه هوشمند سیستم</span>
          </div>
          <Badge variant={severityInfo.badgeVariant} className="text-[10px] py-0 px-1.5 font-medium">
            {severityInfo.label}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-3.5 pt-1 space-y-2">
        <span className="text-xs font-bold text-foreground block">
          {data?.title}
        </span>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {data?.description}
        </p>
      </CardContent>

      {actionText && (
        <CardFooter className="p-3.5 pt-0 flex items-center justify-end">
          <Button
            size="sm"
            variant="default"
            onClick={handleClick}
            className="h-7 px-3 text-xs gap-1.5 font-bold"
            title={actionText}
          >
            <Sparkles className="h-3 w-3" />
            <span>{actionText}</span>
            <ArrowLeft className="h-3 w-3" />
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}
