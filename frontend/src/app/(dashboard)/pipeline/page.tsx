"use client";

import React, { useState } from "react";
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
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { formatMoney, toPersianDigits } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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

export default function PipelinePage() {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();

  const [selectedDeal, setSelectedDeal] = useState<any>(null);
  const [lostModalOpen, setLostModalOpen] = useState(false);
  const [dealToMarkLost, setDealToMarkLost] = useState<any>(null);
  const [createDealOpen, setCreateDealOpen] = useState(false);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);

  // Quick create state
  const [newDealTitle, setNewDealTitle] = useState("");
  const [newDealValue, setNewDealValue] = useState<number>(0);
  const [newDealCustomerId, setNewDealCustomerId] = useState("");
  const [newDealStageId, setNewDealStageId] = useState("");

  // Query Board
  const { data: boardData, isLoading, refetch } = useQuery({
    queryKey: ["pipeline-board"],
    queryFn: () => apiFetch<any>("/deals/board"),
  });

  // Query Customers for selection
  const { data: customersData } = useQuery({
    queryKey: ["customers-quick"],
    queryFn: () => apiFetch<any>("/customers?page=1&page_size=50"),
  });

  const stageTransitionMutation = useMutation({
    mutationFn: ({ dealId, stageId }: { dealId: string; stageId: string }) =>
      apiFetch(`/deals/${dealId}/stage`, {
        method: "PATCH",
        body: JSON.stringify({ stage_id: stageId }),
      }),
    onMutate: async ({ dealId, stageId }) => {
      await queryClient.cancelQueries({ queryKey: ["pipeline-board"] });
      const prevBoard = queryClient.getQueryData(["pipeline-board"]);
      queryClient.setQueryData(["pipeline-board"], (old: any) => {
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
        queryClient.setQueryData(["pipeline-board"], context.prevBoard);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["pipeline-board"] });
    },
  });

  const handleStageTransition = (dealId: string, targetStageId: string) => {
    stageTransitionMutation.mutate({ dealId, stageId: targetStageId });
  };

  const handleCreateDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDealCustomerId) {
      alert("لطفاً یک مشتری را انتخاب فرمایید.");
      return;
    }
    try {
      await apiFetch("/deals", {
        method: "POST",
        body: JSON.stringify({
          title: newDealTitle,
          value: Number(newDealValue),
          customer_id: newDealCustomerId,
          stage_id: newDealStageId || (boardData?.stages?.[0]?.stage?.id as string | undefined),
        }),
      });
      setCreateDealOpen(false);
      setNewDealTitle("");
      setNewDealValue(0);
      setNewDealCustomerId("");
      queryClient.invalidateQueries({ queryKey: ["pipeline-board"] });
    } catch (err: any) {
      alert(err.detail || "خطا در ثبت معامله.");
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
                {toPersianDigits(boardData?.total_deal_count || 0)} معامله فعال
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              مجموع ارزش فرصت‌ها:{" "}
              <strong className="text-foreground">
                {formatMoney(boardData?.total_pipeline_value || 0)}
              </strong>
            </p>
          </div>

          <Button onClick={() => setCreateDealOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            <span>معامله جدید</span>
          </Button>
        </div>

        {/* Kanban Board Container */}
        {isLoading ? (
          <div className="text-center py-20 text-xs text-muted-foreground">
            در حال بارگذاری تخته معاملات...
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-6 select-none snap-x">
            {boardData?.stages?.map((stageCol: any, stageIdx: number) => {
              const stage = stageCol.stage;
              const deals = stageCol.deals;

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
                  className={`w-80 shrink-0 bg-muted/30 border rounded-3xl p-4 flex flex-col max-h-[calc(100vh-220px)] snap-start transition-colors ${
                    dragOverStageId === stage.id
                      ? "border-primary bg-primary/5 shadow-md"
                      : "border-border/70"
                  }`}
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
                        {toPersianDigits(stageCol.deal_count)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>احتمال برد: {toPersianDigits(stage.win_probability)}٪</span>
                      <span className="font-bold text-foreground">
                        {formatMoney(stageCol.total_value)}
                      </span>
                    </div>
                  </div>

                  {/* Deals Scrollable List */}
                  <div className="flex-1 overflow-y-auto pt-3 space-y-3">
                    {deals.length === 0 ? (
                      <div className="text-center py-12 text-[11px] text-muted-foreground border border-dashed border-border rounded-2xl">
                        هیچ معامله‌ای در این مرحله نیست
                      </div>
                    ) : (
                      deals.map((deal: any) => (
                        <div
                          key={deal.id}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              "application/json",
                              JSON.stringify({ dealId: deal.id, sourceStageId: stage.id })
                            );
                            e.dataTransfer.effectAllowed = "move";
                          }}
                          onClick={() => setSelectedDeal(deal)}
                          className={`p-4 rounded-2xl border bg-card hover:border-primary/40 hover:shadow-md transition-all cursor-grab active:cursor-grabbing space-y-3 relative group ${
                            deal.is_rotten
                              ? "border-destructive/40 bg-destructive/5"
                              : "border-border"
                          }`}
                        >
                          {deal.is_rotten && (
                            <div className="flex items-center gap-1 text-[10px] font-black text-destructive">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              <span>فرصت راکد (بدون فعالیت)</span>
                            </div>
                          )}

                          <div>
                            <h4 className="text-xs font-black text-foreground group-hover:text-primary transition-colors">
                              {deal.title}
                            </h4>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              {deal.customer?.name}
                            </p>
                          </div>

                          <div className="flex items-center justify-between text-xs pt-1 border-t border-border/50">
                            <span className="font-extrabold text-foreground">
                              {formatMoney(deal.value, deal.currency)}
                            </span>

                            {/* Mobile / Quick Stage Move Buttons */}
                            <div
                              className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {stageIdx > 0 && (
                                <button
                                  onClick={() =>
                                    handleStageTransition(
                                      deal.id,
                                      boardData.stages[stageIdx - 1].stage.id
                                    )
                                  }
                                  className="h-6 w-6 rounded-lg bg-muted flex items-center justify-center hover:bg-muted/80 text-foreground"
                                  title="مرحله قبل"
                                >
                                  <ArrowRight className="h-3 w-3" />
                                </button>
                              )}
                              {stageIdx < boardData.stages.length - 1 && (
                                <button
                                  onClick={() =>
                                    handleStageTransition(
                                      deal.id,
                                      boardData.stages[stageIdx + 1].stage.id
                                    )
                                  }
                                  className="h-6 w-6 rounded-lg bg-muted flex items-center justify-center hover:bg-muted/80 text-foreground"
                                  title="مرحله بعد"
                                >
                                  <ArrowLeft className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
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
                <label className="text-xs font-bold text-foreground">
                  عنوان معامله
                </label>
                <Input
                  value={newDealTitle}
                  onChange={(e) => setNewDealTitle(e.target.value)}
                  placeholder="مثال: قرارداد فروش لایسنس سالانه"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">
                  ارزش معامله (تومان)
                </label>
                <Input
                  type="number"
                  dir="ltr"
                  value={newDealValue || ""}
                  onChange={(e) => setNewDealValue(Number(e.target.value))}
                  placeholder="0"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">
                  انتخاب مشتری
                </label>
                <select
                  value={newDealCustomerId}
                  onChange={(e) => setNewDealCustomerId(e.target.value)}
                  className="w-full h-11 rounded-2xl border border-input bg-card px-3 text-xs font-bold text-foreground focus:outline-none"
                  required
                >
                  <option value="">انتخاب از فهرست مشتریان...</option>
                  {customersData?.items?.map((cust: any) => (
                    <option key={cust.id} value={cust.id}>
                      {cust.name} ({cust.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground">
                  مرحله اولیه
                </label>
                <select
                  value={newDealStageId}
                  onChange={(e) => setNewDealStageId(e.target.value)}
                  className="w-full h-11 rounded-2xl border border-input bg-card px-3 text-xs font-bold text-foreground focus:outline-none"
                >
                  {boardData?.stages?.map((s: any) => (
                    <option key={s.stage.id} value={s.stage.id}>
                      {s.stage.title}
                    </option>
                  ))}
                </select>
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
