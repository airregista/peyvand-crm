"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useSearchParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Kanban as KanbanIcon,
  Plus,
  AlertTriangle,
  Clock,
  ArrowLeft,
  ArrowRight,
  TrendingUp,
  Building2,
  Phone,
  DollarSign,
  ChevronLeft,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch, getApiErrorMessage } from "@/lib/api";
import { formatMoney, toPersianDigits, parsePersianDigits } from "@/lib/formatters";
import { useToast } from "@/lib/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { MoneyField } from "@/components/shared/money-field";
import { PIPELINE_CUSTOMERS_PAGE_SIZE } from "@/lib/constants";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DealDetailSheet,
  LostReasonModal,
} from "@/components/deals/deal-sheet";
import { PipelineMetricsBar } from "./components/pipeline-metrics-bar";

export default function PipelinePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const searchParams = useSearchParams();

  const [selectedDeal, setSelectedDeal] = useState<any>(null);
  const [lostModalOpen, setLostModalOpen] = useState(false);
  const [dealToMarkLost, setDealToMarkLost] = useState<any>(null);
  const [createDealOpen, setCreateDealOpen] = useState(false);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);
  // Initialize from chart deep-links per FR-010 (/pipeline?stage_id=...&status=lost&lost_reason=...)
  const [statusFilter, setStatusFilter] = useState<string>(
    () => (searchParams.get("status") === "lost" ? "lost" : "open")
  );
  const [ownerFilter, setOwnerFilter] = useState<string>("all");
  const [allOwners, setAllOwners] = useState<{ id: string; name: string }[]>([]);

  const stageIdParam = searchParams.get("stage_id");
  const lostReasonParam = searchParams.get("lost_reason");
  const dealIdParam = searchParams.get("dealId") || searchParams.get("deal_id");

  const isManagerOrAdmin =
    user?.role === "admin" || user?.role === "sales_manager";

  // Active query cache key aligned with active status and owner filters (T017)
  const activeBoardKey = ["pipeline-board", statusFilter, ownerFilter];

  // Quick create state
  const [newDealTitle, setNewDealTitle] = useState("");
  const [newDealValue, setNewDealValue] = useState<number>(0);
  const [newDealCustomerId, setNewDealCustomerId] = useState("");
  const [newDealStageId, setNewDealStageId] = useState("");

  // Query Board
  const { data: boardData, isLoading, refetch } = useQuery({
    queryKey: activeBoardKey,
    queryFn: () => {
      let url = `/deals/board?status=${statusFilter || "open"}`;
      if (ownerFilter && ownerFilter !== "all") {
        url += `&owner_id=${ownerFilter}`;
      }
      return apiFetch<any>(url);
    },
  });

  // Auto-select deep-linked deal if dealId / deal_id param is present (FR-022)
  const lastAutoOpenedDealIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!dealIdParam) {
      lastAutoOpenedDealIdRef.current = null;
      return;
    }
    if (lastAutoOpenedDealIdRef.current === dealIdParam) {
      return;
    }
    if (isLoading && !boardData) {
      return;
    }
    if (boardData?.stages) {
      for (const st of boardData.stages) {
        const found = st.deals?.find((d: any) => d.id === dealIdParam);
        if (found) {
          lastAutoOpenedDealIdRef.current = dealIdParam;
          setSelectedDeal(found);
          return;
        }
      }
    }
    let cancelled = false;
    lastAutoOpenedDealIdRef.current = dealIdParam;
    apiFetch<any>(`/deals/${dealIdParam}`)
      .then((deal) => {
        if (!cancelled && deal?.id) setSelectedDeal(deal);
      })
      .catch(() => {
        // Ignore invalid or inaccessible deep-link deal gracefully
      });
    return () => {
      cancelled = true;
    };
  }, [dealIdParam, boardData, isLoading]);

  React.useEffect(() => {
    if (boardData?.stages) {
      setAllOwners((prev) => {
        const map = new Map<string, string>();
        prev.forEach((o) => map.set(o.id, o.name));
        for (const st of boardData.stages) {
          for (const d of st.deals || []) {
            if (d.owner?.id && d.owner?.full_name) {
              map.set(d.owner.id, d.owner.full_name);
            }
          }
        }
        return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
      });
    }
  }, [boardData]);

  // Scroll to deep-linked stage column once the board has loaded (FR-010).
  // scrollIntoView(inline:"center") on a nested x-scroller also scrolls the PAGE
  // vertically; scroll the board container itself instead.
  useEffect(() => {
    if (!isLoading && stageIdParam && boardData?.stages) {
      const scroller = (window as any).__boardScroller as HTMLElement | null;
      const target = document.getElementById(`stage-col-${stageIdParam}`) as HTMLElement | null;
      if (!scroller || !target) return;
      // RTL: offsetLeft grows negative relative to the scroll container
      const offset =
        target.offsetLeft - scroller.offsetLeft - scroller.clientWidth / 2 + target.offsetWidth / 2;
      scroller.scrollTo({ left: offset, behavior: "smooth" });
    }
  }, [isLoading, stageIdParam, boardData]);

  // Query Customers for selection
  const { data: customersData } = useQuery({
    queryKey: ["customers-quick"],
    queryFn: () => apiFetch<any>(`/customers?page=1&page_size=${PIPELINE_CUSTOMERS_PAGE_SIZE}`),
  });

  const stageTransitionMutation = useMutation({
    mutationFn: ({ dealId, stageId }: { dealId: string; stageId: string }) =>
      apiFetch(`/deals/${dealId}/stage`, {
        method: "PATCH",
        body: JSON.stringify({ stage_id: stageId }),
      }),
    onMutate: async ({ dealId, stageId }) => {
      await queryClient.cancelQueries({ queryKey: activeBoardKey });
      const prevBoard = queryClient.getQueryData(activeBoardKey);
      queryClient.setQueryData(activeBoardKey, (old: any) => {
        if (!old || !old.stages) return old;
        let movedDeal: any = null;
        const newStages = old.stages
          .map((col: any) => {
            const deal = col.deals?.find((d: any) => d.id === dealId);
            if (deal) {
              movedDeal = { ...deal, stage_id: stageId };
              const remaining = col.deals.filter((d: any) => d.id !== dealId);
              return {
                ...col,
                deals: remaining,
                deal_count: remaining.length,
                total_value: remaining.reduce(
                  (sum: number, d: any) => sum + (Number(d.value) || 0),
                  0
                ),
              };
            }
            return col;
          })
          .map((col: any) => {
            if (col.stage.id === stageId && movedDeal) {
              const added = [...col.deals, movedDeal];
              return {
                ...col,
                deals: added,
                deal_count: added.length,
                total_value: added.reduce(
                  (sum: number, d: any) => sum + (Number(d.value) || 0),
                  0
                ),
              };
            }
            return col;
          });
        return { ...old, stages: newStages };
      });
      return { prevBoard };
    },
    onError: (_err, _vars, context) => {
      if (context?.prevBoard) {
        queryClient.setQueryData(activeBoardKey, context.prevBoard);
      }
      toast({
        title: "خطا در انتقال مرحله معامله",
        variant: "destructive",
      });
    },
    onSuccess: () => {
      toast({
        title: "مرحله معامله به‌روزرسانی شد",
        variant: "success",
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: activeBoardKey });
      queryClient.invalidateQueries({ queryKey: ["pipeline-board"] });
    },
  });

  const handleStageTransition = (dealId: string, targetStageId: string) => {
    stageTransitionMutation.mutate({ dealId, stageId: targetStageId });
  };

  const handleCreateDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDealCustomerId) {
      toast({
        title: "مشتری انتخاب نشده است",
        description: "لطفاً یک مشتری را برای این معامله انتخاب فرمایید",
        variant: "destructive",
      });
      return;
    }
    try {
      await apiFetch("/deals", {
        method: "POST",
        body: JSON.stringify({
          title: newDealTitle.trim(),
          value: Number(newDealValue) || 0,
          customer_id: newDealCustomerId,
          stage_id: newDealStageId || (boardData?.stages?.[0]?.stage?.id as string | undefined),
        }),
      });
      setCreateDealOpen(false);
      setNewDealTitle("");
      setNewDealValue(0);
      setNewDealCustomerId("");
      setNewDealStageId("");
      queryClient.invalidateQueries({ queryKey: activeBoardKey });
      queryClient.invalidateQueries({ queryKey: ["pipeline-board"] });
      toast({
        title: "معامله با موفقیت ثبت شد",
        description: `کارت «${newDealTitle}» به پایپ‌لاین افزوده گردید`,
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در ثبت معامله",
        description: getApiErrorMessage(err, "مشکلی در ذخیره اطلاعات پیش آمد"),
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-foreground tracking-tight">
                {boardData?.pipeline_title || "پایپ‌لاین فروش و معاملات"}
              </h1>
              <span className="rounded-full bg-accent text-accent-foreground px-2.5 py-0.5 text-xs font-black">
                {toPersianDigits(boardData?.total_deal_count || 0)} معامله
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              ارزش کل پایپ‌لاین:{" "}
              <strong className="text-foreground">
                {formatMoney(boardData?.total_pipeline_value || 0)}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="w-40">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger
                  className="h-10 rounded-2xl bg-card border-border text-xs"
                  aria-label="فیلتر وضعیت معاملات"
                >
                  <SelectValue placeholder="فیلتر وضعیت">
                    {({
                      open: "معاملات فعال",
                      won: "موفق / Won",
                      lost: "ناموفق / Lost",
                      all: "همه معاملات",
                    } as Record<string, string>)[statusFilter] || "فیلتر وضعیت"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="open">معاملات فعال</SelectItem>
                    <SelectItem value="won">موفق / Won</SelectItem>
                    <SelectItem value="lost">ناموفق / Lost</SelectItem>
                    <SelectItem value="all">همه معاملات</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            {/* Owner Filter Dropdown for Sales Manager & Admin (T067) */}
            {isManagerOrAdmin && (
              <div className="w-44">
                <Select value={ownerFilter} onValueChange={setOwnerFilter}>
                  <SelectTrigger
                    className="h-10 rounded-2xl bg-card border-border text-xs"
                    aria-label="فیلتر کارشناس مسئول"
                  >
                    <SelectValue placeholder="همه کارشناسان">
                      {ownerFilter === "all"
                        ? "همه کارشناسان"
                        : allOwners.find((o) => o.id === ownerFilter)?.name || "همه کارشناسان"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="all">همه کارشناسان</SelectItem>
                      {allOwners.map((owner) => (
                        <SelectItem key={owner.id} value={owner.id}>
                          {owner.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Lost Reason Deep Link Indicator (T018) */}
            {lostReasonParam && (
              <Badge variant="outline" className="text-xs px-2.5 py-1 bg-destructive/10 text-destructive border-destructive/20 gap-1.5 font-bold">
                <span>علت باخت: {lostReasonParam}</span>
              </Badge>
            )}

            <Button onClick={() => setCreateDealOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              <span>معامله جدید</span>
            </Button>
          </div>
        </div>

        {/* In-Context Pipeline Metrics Bar */}
        <PipelineMetricsBar
          boardData={boardData}
          onStageSelect={(stageId) => {
            const scroller = (window as any).__boardScroller as HTMLElement | null;
            const target = document.getElementById(`stage-col-${stageId}`) as HTMLElement | null;
            if (scroller && target) {
              const offset =
                target.offsetLeft - scroller.offsetLeft - scroller.clientWidth / 2 + target.offsetWidth / 2;
              scroller.scrollTo({ left: offset, behavior: "smooth" });
            }
          }}
        />

        {/* Kanban Board Container */}
        {isLoading ? (
          <div className="text-center py-20 text-xs text-muted-foreground">
            در حال بارگذاری تخته معاملات...
          </div>
        ) : (
          <div
            dir="rtl"
            ref={(el) => {
              // expose board scroller for deep-link auto-scroll (FR-010)
              (window as any).__boardScroller = el;
            }}
            className="flex gap-4 overflow-x-auto pb-6 select-none snap-x snap-mandatory scroll-smooth touch-pan-x focus:outline-none"
          >
            {boardData?.stages?.map((stageCol: any, stageIdx: number) => {
              const stage = stageCol.stage;
              const deals = lostReasonParam
                ? stageCol.deals?.filter(
                    (d: any) =>
                      d.lost_reason_category === lostReasonParam ||
                      d.lost_reason === lostReasonParam
                  ) || []
                : stageCol.deals || [];
              const isDropTarget = dragOverStageId === stage.id;
              // Deep-linked stage from chart click per FR-010 — visually highlighted
              const isDeepLinked = stageIdParam === stage.id;

              return (
                <div
                  key={stage.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverStageId !== stage.id) setDragOverStageId(stage.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverStageId === stage.id) setDragOverStageId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverStageId(null);
                    try {
                      const data = JSON.parse(e.dataTransfer.getData("application/json"));
                      if (data?.dealId && data?.sourceStageId !== stage.id) {
                        handleStageTransition(data.dealId, stage.id);
                      }
                    } catch {}
                  }}
                  className={`w-80 shrink-0 rounded-3xl p-4 flex flex-col max-h-[calc(100vh-220px)] snap-start transition-all duration-200 ${
                    isDropTarget
                      ? "border-2 border-primary bg-primary/10 shadow-lg ring-2 ring-primary/20 scale-[1.01]"
                      : isDeepLinked
                      ? "border-2 border-accent bg-accent/10 ring-2 ring-accent/30"
                      : "border border-border/70 bg-muted/30"
                  }`}
                  id={`stage-col-${stage.id}`}
                >
                  {/* Column Header */}
                  <div className="pb-3 border-b border-border/60 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                        <h3 className="text-xs font-black text-foreground">
                          {stage.title}
                        </h3>
                      </div>
                      <span className="text-[11px] font-black text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                        {toPersianDigits(lostReasonParam ? deals.length : stageCol.deal_count)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>احتمال برد: {toPersianDigits(stage.win_probability)}٪</span>
                      <span className="font-bold text-foreground">
                        {formatMoney(
                          lostReasonParam
                            ? deals.reduce((sum: number, d: any) => sum + (Number(d.value) || 0), 0)
                            : stageCol.total_value
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Drop-target visual indicator */}
                  {isDropTarget && (
                    <div className="mt-3 p-3 rounded-2xl border-2 border-dashed border-primary/60 bg-primary/5 text-center text-xs font-bold text-primary animate-pulse">
                      رها کردن معامله در این مرحله
                    </div>
                  )}

                  {/* Deals Scrollable List */}
                  <div className="flex-1 overflow-y-auto pt-3 space-y-3">
                    {deals.length === 0 ? (
                      <div className="text-center py-12 text-[11px] text-muted-foreground border border-dashed border-border rounded-2xl">
                        هیچ معامله‌ای در این مرحله نیست
                      </div>
                    ) : (
                      deals.map((deal: any) => {
                        const isTerminal = deal.status === "won" || deal.status === "lost";

                        return (
                          <div
                            key={deal.id}
                            draggable={!isTerminal}
                            onDragStart={(e) => {
                              if (isTerminal) {
                                e.preventDefault();
                                return;
                              }
                              e.dataTransfer.setData(
                                "application/json",
                                JSON.stringify({ dealId: deal.id, sourceStageId: stage.id })
                              );
                              e.dataTransfer.effectAllowed = "move";
                            }}
                            onClick={() => setSelectedDeal(deal)}
                            className={`p-4 rounded-2xl border bg-card hover:border-primary/40 hover:shadow-md transition-all space-y-3 relative group ${
                              isTerminal
                                ? "cursor-pointer opacity-90"
                                : "cursor-grab active:cursor-grabbing"
                            } ${
                              deal.status === "won"
                                ? "border-success/30 bg-success/5"
                                : deal.status === "lost"
                                ? "border-destructive/30 bg-destructive/5"
                                : deal.is_rotten
                                ? "border-destructive/40 bg-destructive/5"
                                : "border-border"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 flex-wrap">
                              {deal.is_rotten && !isTerminal && (
                                <Badge variant="destructive" className="text-[10px] gap-1 px-2 py-0.5 font-bold">
                                  <AlertTriangle className="h-3 w-3 shrink-0" />
                                  <span>فرصت پوسیده</span>
                                </Badge>
                              )}
                              {deal.status === "won" && (
                                <Badge variant="success" className="text-[10px] gap-1 px-2 py-0.5">
                                  <CheckCircle2 className="h-3 w-3" />
                                  <span>موفق</span>
                                </Badge>
                              )}
                              {deal.status === "lost" && (
                                <Badge variant="destructive" className="text-[10px] gap-1 px-2 py-0.5">
                                  <XCircle className="h-3 w-3" />
                                  <span>ناموفق</span>
                                </Badge>
                              )}
                              {deal.owner && (
                                <span className="text-[10px] text-muted-foreground font-bold ms-auto">
                                  مسئول: {deal.owner.full_name}
                                </span>
                              )}
                            </div>

                            <div>
                              <h4 className="text-xs font-black text-foreground group-hover:text-primary transition-colors">
                                {deal.title}
                              </h4>
                              <p className="text-[11px] text-muted-foreground mt-0.5">
                                {deal.customer?.name}
                              </p>
                            </div>

                            {(deal.contract_date || deal.expected_close_date) && (
                              <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                                <Clock className="h-3 w-3" />
                                <span>
                                  تاریخ قرارداد:{" "}
                                  {new Date(
                                    deal.contract_date || deal.expected_close_date
                                  ).toLocaleDateString("fa-IR")}
                                </span>
                              </div>
                            )}

                            <div className="flex items-center justify-between text-xs pt-1 border-t border-border/50">
                              <span className="font-extrabold text-foreground">
                                {formatMoney(deal.value, deal.currency)}
                              </span>

                              {/* Mobile / Quick Stage Move Buttons: disabled for terminal deals */}
                              {!isTerminal && (
                                <div
                                  className="flex items-center gap-1"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {stageIdx > 0 && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() =>
                                        handleStageTransition(
                                          deal.id,
                                          boardData.stages[stageIdx - 1].stage.id
                                        )
                                      }
                                      className="h-11 w-11 rounded-xl bg-muted hover:bg-muted/80 active:scale-95 text-foreground"
                                      title="مرحله قبل"
                                      aria-label="مرحله قبل"
                                    >
                                      <ArrowRight className="h-5 w-5" />
                                    </Button>
                                  )}
                                  {stageIdx < boardData.stages.length - 1 && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() =>
                                        handleStageTransition(
                                          deal.id,
                                          boardData.stages[stageIdx + 1].stage.id
                                        )
                                      }
                                      className="h-11 w-11 rounded-xl bg-muted hover:bg-muted/80 active:scale-95 text-foreground"
                                      title="مرحله بعد"
                                      aria-label="مرحله بعد"
                                    >
                                      <ArrowLeft className="h-5 w-5" />
                                    </Button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Selected Deal Detail Sheet */}
        {selectedDeal && (
          <DealDetailSheet
            deal={selectedDeal}
            stages={boardData?.stages?.map((s: any) => s.stage) || []}
            onClose={() => setSelectedDeal(null)}
            onUpdated={() => {
              queryClient.invalidateQueries({ queryKey: ["pipeline-board"] });
              refetch();
              setSelectedDeal(null);
            }}
            onTriggerLostModal={(deal) => {
              setDealToMarkLost(deal);
              setLostModalOpen(true);
            }}
          />
        )}

        {/* Lost Reason Modal */}
        {dealToMarkLost && (
          <LostReasonModal
            deal={dealToMarkLost}
            open={lostModalOpen}
            onOpenChange={setLostModalOpen}
            onSuccess={() => {
              queryClient.invalidateQueries({ queryKey: ["pipeline-board"] });
              refetch();
              setDealToMarkLost(null);
            }}
          />
        )}

        {/* Quick Create Deal Dialog */}
        <Dialog open={createDealOpen} onOpenChange={setCreateDealOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>ایجاد کارت معامله جدید</DialogTitle>
            </DialogHeader>

            <form onSubmit={handleCreateDeal} className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground">
                  عنوان معامله
                </Label>
                <Input
                  value={newDealTitle}
                  onChange={(e) => setNewDealTitle(e.target.value)}
                  placeholder="مثال: قرارداد فروش لایسنس سالانه"
                  required
                />
              </div>

              <MoneyField
                value={newDealValue}
                onChange={setNewDealValue}
                label="ارزش معامله"
                currencyLabel="تومان"
                required
              />

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground">
                  انتخاب مشتری
                </Label>
                <Select
                  value={newDealCustomerId}
                  onValueChange={setNewDealCustomerId}
                >
                  <SelectTrigger className="h-11 rounded-2xl" aria-label="انتخاب مشتری">
                    <SelectValue placeholder="انتخاب از فهرست مشتریان...">
                      {customersData?.items?.find((cust: any) => cust.id === newDealCustomerId)?.name}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {customersData?.items?.map((cust: any) => (
                        <SelectItem key={cust.id} value={cust.id}>
                          {cust.name} {cust.phone ? `(${toPersianDigits(cust.phone)})` : ""}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-foreground">
                  مرحله اولیه
                </Label>
                <Select
                  value={newDealStageId || (boardData?.stages?.[0]?.stage?.id ?? "")}
                  onValueChange={setNewDealStageId}
                >
                  <SelectTrigger className="h-11 rounded-2xl" aria-label="انتخاب مرحله اولیه">
                    <SelectValue placeholder="انتخاب مرحله...">
                      {
                        boardData?.stages?.find(
                          (s: any) => s.stage.id === (newDealStageId || boardData?.stages?.[0]?.stage?.id)
                        )?.stage?.title
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {boardData?.stages?.map((s: any) => (
                        <SelectItem key={s.stage.id} value={s.stage.id}>
                          {s.stage.title}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateDealOpen(false)}
                >
                  انصراف
                </Button>
                <Button type="submit">ثبت در پایپ‌لاین</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
  );
}
