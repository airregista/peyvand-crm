"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X, CheckCircle2, AlertTriangle, FileText, Filter } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { toPersianDigits, formatJalaliDate } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface CampaignLogSheetProps {
  campaign: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CampaignLogSheet({
  campaign,
  open,
  onOpenChange,
}: CampaignLogSheetProps) {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);

  const { data: logsData, isLoading } = useQuery({
    queryKey: ["campaign-logs", campaign?.id, statusFilter, page],
    queryFn: () => {
      const url = `/campaigns/${campaign.id}/logs?page=${page}&page_size=50${
        statusFilter !== "all" ? `&status=${statusFilter}` : ""
      }`;
      return apiFetch<any>(url);
    },
    enabled: Boolean(open && campaign?.id),
  });

  const logs = logsData?.items ?? [];
  const totalLogs = logsData?.total ?? 0;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full max-w-2xl p-0 flex flex-col h-full bg-card border-s border-border shadow-2xl font-vazirmatn text-right"
      >
        {/* Header */}
        <SheetHeader className="p-6 border-b border-border flex flex-row items-center justify-between space-y-0 text-right">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              <SheetTitle className="text-base font-extrabold text-foreground">
                گزارش جزئیات ارسال: {campaign?.title}
              </SheetTitle>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              مجموع مخاطبان: {toPersianDigits(campaign?.total_recipients || 0)} نفر | ارسال موفق:{" "}
              {toPersianDigits(campaign?.sent_count || 0)} | ناموفق:{" "}
              {toPersianDigits(campaign?.failed_count || 0)}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onOpenChange(false)}
            className="h-10 w-10 rounded-full"
            aria-label="بستن"
          >
            <X className="h-5 w-5" />
          </Button>
        </SheetHeader>

        {/* Filter Bar */}
        <div className="p-4 border-b border-border/60 bg-muted/20 flex items-center justify-between">
          <Tabs value={statusFilter} onValueChange={(val) => { setStatusFilter(val); setPage(1); }}>
            <TabsList className="bg-muted/60 p-1 rounded-xl h-9 inline-flex">
              <TabsTrigger value="all" className="rounded-lg text-xs font-bold px-3 py-1">
                همه ({toPersianDigits(totalLogs)})
              </TabsTrigger>
              <TabsTrigger value="sent" className="rounded-lg text-xs font-bold px-3 py-1">
                موفق
              </TabsTrigger>
              <TabsTrigger value="failed" className="rounded-lg text-xs font-bold px-3 py-1">
                ناموفق
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Logs Table */}
        <div className="flex-1 overflow-y-auto p-4">
          {isLoading ? (
            <div className="text-center py-20 text-xs text-muted-foreground">
              در حال دریافت لاگ‌های ارسال...
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-16 rounded-2xl border border-dashed border-border bg-card/40 space-y-2">
              <p className="text-xs font-bold text-muted-foreground">
                هیچ رکوردی برای این فیلتر ثبت نشده است.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12 text-center">#</TableHead>
                  <TableHead>گیرنده</TableHead>
                  <TableHead>وضعیت</TableHead>
                  <TableHead>جزئیات و علت خطا</TableHead>
                  <TableHead>زمان ارسال</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log: any, idx: number) => {
                  const isSuccess = log.status === "sent" || log.status === "delivered";

                  return (
                    <TableRow key={log.id || idx}>
                      <TableCell className="text-center text-xs text-muted-foreground">
                        {toPersianDigits(idx + 1)}
                      </TableCell>
                      <TableCell className="font-bold text-xs" dir="ltr">
                        {toPersianDigits(log.recipient)}
                      </TableCell>
                      <TableCell>
                        {isSuccess ? (
                          <Badge variant="success" className="gap-1 text-[10px] px-2 py-0.5">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>موفق</span>
                          </Badge>
                        ) : (
                          <Badge variant="destructive" className="gap-1 text-[10px] px-2 py-0.5">
                            <AlertTriangle className="h-3 w-3" />
                            <span>ناموفق</span>
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-xs">
                        {log.error_message || (isSuccess ? "تحویل به شبکه مخابراتی" : "خطای نامشخص")}
                      </TableCell>
                      <TableCell className="text-[11px] text-muted-foreground whitespace-nowrap">
                        {log.sent_at ? formatJalaliDate(log.sent_at, { includeTime: true }) : "-"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
