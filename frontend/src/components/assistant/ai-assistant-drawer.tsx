"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Send,
  RefreshCw,
  Search,
  BarChart3,
  Clock,
  History,
  Plus,
} from "lucide-react";
import { PeyvandLogo } from "@/components/shared/peyvand-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  GenerativeLeadCardList,
  GenerativeMetricWidget,
  TaskListCard,
  TaskActionCard,
  AccessRestrictedCard,
  LeadBatchCard,
  DealPipelineCard,
  CustomerSummaryCard,
  RecommendationCard,
} from "@/components/generative-ui/widgets";
import { ReasoningTrace } from "./reasoning-trace";
import { SessionHistorySelect } from "./session-history-select";
import {
  sendAiChatMessage,
  confirmAiAction,
  listAiChatSessions,
  createAiChatSession,
  getAiSessionMessages,
  updateAiSessionTitle,
  deleteAiChatSession,
  AiChatSessionItem,
  AiChatMessageItem,
} from "@/lib/ai-api";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  widget?: string | null;
  data?: any;
  reasoning?: string | null;
}

const DEFAULT_WELCOME_MESSAGE: ChatMessage = {
  id: "m-welcome",
  role: "assistant",
  text: "سلام! من دستیار هوشمند CRM پیوند هستم. چطور می‌توانم در مدیریت فروش، سرنخ‌ها و وظایف کمکتان کنم؟",
};

export function AiAssistantDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessions, setSessions] = useState<AiChatSessionItem[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | undefined>(undefined);
  const [showHistory, setShowHistory] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([DEFAULT_WELCOME_MESSAGE]);
  const [expandedTextIds, setExpandedTextIds] = useState<Record<string, boolean>>({});

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load user sessions when drawer opens
  const fetchSessions = useCallback(async () => {
    try {
      setSessionsLoading(true);
      const list = await listAiChatSessions();
      setSessions(list);
      if (!activeSessionId && list.length > 0) {
        setActiveSessionId(list[0].id);
      }
    } catch (err) {
      console.error("Failed to list chat sessions", err);
    } finally {
      setSessionsLoading(false);
    }
  }, [activeSessionId]);

  useEffect(() => {
    if (open) {
      fetchSessions();
    }
  }, [open, fetchSessions]);

  // Load message history when activeSessionId changes
  const loadSessionMessages = useCallback(async (sessionId: string) => {
    try {
      setLoading(true);
      const history = await getAiSessionMessages(sessionId);
      if (history.length > 0) {
        const mapped = history.map((m: AiChatMessageItem) => ({
          id: m.id,
          role: m.role as "user" | "assistant",
          text: m.text || m.content,
          widget: m.widget || m.widget_type,
          data: m.data || m.widget_payload,
          reasoning: m.reasoning || m.reasoning_trace,
        }));
        setMessages(mapped);
      } else {
        setMessages([DEFAULT_WELCOME_MESSAGE]);
      }
    } catch (err) {
      console.error("Failed to load session messages", err);
      setMessages([DEFAULT_WELCOME_MESSAGE]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeSessionId) {
      loadSessionMessages(activeSessionId);
    }
  }, [activeSessionId, loadSessionMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userText = input.trim();
    setInput("");

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: userText,
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await sendAiChatMessage({
        message: userText,
        session_id: activeSessionId,
      });

      if (res.session_id && res.session_id !== activeSessionId) {
        setActiveSessionId(res.session_id);
        fetchSessions();
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: res.text || res.content || "",
        widget: res.widget || res.widget_type,
        data: res.data || res.widget_payload,
        reasoning: res.reasoning || res.reasoning_trace,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text: "متاسفانه در برقراری ارتباط با مدل هوش مصنوعی مشکلی رخ داد. لطفاً مجدداً امتحان کنید.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateNewSession = async () => {
    try {
      setSessionsLoading(true);
      const created = await createAiChatSession("گفتگوی جدید");
      setSessions((prev) => [created, ...prev]);
      setActiveSessionId(created.id);
      setMessages([DEFAULT_WELCOME_MESSAGE]);
      setShowHistory(false);
    } catch (err) {
      console.error("Failed to create new session", err);
    } finally {
      setSessionsLoading(false);
    }
  };

  const handleSelectSession = (sessionId: string) => {
    setActiveSessionId(sessionId);
    setShowHistory(false);
  };

  const handleRenameSession = async (sessionId: string, newTitle: string) => {
    const updated = await updateAiSessionTitle(sessionId, newTitle);
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, title: updated.title } : s))
    );
  };

  const handleDeleteSession = async (sessionId: string) => {
    await deleteAiChatSession(sessionId);
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    if (activeSessionId === sessionId) {
      const remaining = sessions.filter((s) => s.id !== sessionId);
      if (remaining.length > 0) {
        setActiveSessionId(remaining[0].id);
      } else {
        handleCreateNewSession();
      }
    }
  };

  const handleQuickPrompt = (promptText: string) => {
    setInput(promptText);
  };

  const handleConfirmAction = async (
    actionType: string,
    stagedParams: Record<string, any>,
    msgId?: string
  ) => {
    await confirmAiAction({
      action_type: actionType as any,
      params: stagedParams,
    });
    if (msgId) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId && m.data
            ? { ...m, data: { ...m.data, status: "confirmed" } }
            : m
        )
      );
    }
  };

  const handleCompleteTask = async (activityId: string, title?: string) => {
    try {
      await confirmAiAction({
        action_type: "COMPLETE_ACTIVITY",
        params: { activity_id: activityId },
      });
      setMessages((prev) => [
        ...prev,
        {
          id: "msg-" + Date.now(),
          role: "assistant",
          text: `وظیفه «${title || "مورد نظر"}» با موفقیت در سامانه تکمیل گردید.`,
        },
      ]);
    } catch (err) {
      console.error("Failed to complete task", err);
    }
  };

  const handleCancelAction = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.data
          ? { ...m, data: { ...m.data, status: "cancelled" } }
          : m
      )
    );
  };

  const handleConvertLeadPrompt = async (leadId: string, leadName?: string) => {
    const promptText = leadName
      ? `سرنخ «${leadName}» را به مشتری تبدیل کن`
      : `سرنخ با شناسه ${leadId} را تبدیل کن`;
    const userMsg: ChatMessage = {
      id: "msg-user-" + Date.now(),
      role: "user",
      text: promptText,
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);
    try {
      const res = await sendAiChatMessage({
        message: promptText,
        session_id: activeSessionId,
      });
      if (res.session_id && res.session_id !== activeSessionId) {
        setActiveSessionId(res.session_id);
      }
      const assistantMsg: ChatMessage = {
        id: "msg-asst-" + Date.now(),
        role: "assistant",
        text: res.text || res.content || "",
        widget: res.widget || res.widget_type,
        data: res.data || res.widget_payload,
        reasoning: res.reasoning || res.reasoning_trace,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      console.error("Failed to convert lead", err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateDealStagePrompt = async (dealId: string, dealTitle?: string) => {
    const promptText = dealTitle
      ? `معامله «${dealTitle}» را تغییر مرحله بده`
      : `معامله با شناسه ${dealId} را تغییر مرحله بده`;
    const userMsg: ChatMessage = {
      id: "msg-user-" + Date.now(),
      role: "user",
      text: promptText,
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);
    try {
      const res = await sendAiChatMessage({
        message: promptText,
        session_id: activeSessionId,
      });
      if (res.session_id && res.session_id !== activeSessionId) {
        setActiveSessionId(res.session_id);
      }
      const assistantMsg: ChatMessage = {
        id: "msg-asst-" + Date.now(),
        role: "assistant",
        text: res.text || res.content || "",
        widget: res.widget || res.widget_type,
        data: res.data || res.widget_payload,
        reasoning: res.reasoning || res.reasoning_trace,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      console.error("Failed to update deal stage", err);
    } finally {
      setLoading(false);
    }
  };

  const handleNavigate = (path: string) => {
    onOpenChange(false);
    router.push(path);
  };

  return (
    <>
      {/* Floating Action Trigger Button */}
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onOpenChange(true)}
        className="fixed bottom-4 start-4 sm:bottom-6 sm:start-auto sm:end-6 z-40 h-12 w-12 sm:h-14 sm:w-14 rounded-full bg-accent text-accent-foreground flex items-center justify-center shadow-2xl hover:scale-105 active:scale-95 group"
        title="دستیار هوش مصنوعی پیوند"
        aria-label="باز کردن دستیار هوش مصنوعی"
      >
        <Sparkles className="h-6 w-6 group-hover:rotate-12 transition-transform" />
      </Button>

      {/* Assistant Drawer via Sheet */}
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="left" className="w-full sm:max-w-md p-0 font-vazirmatn flex flex-col justify-between" dir="rtl">
          {/* Header */}
          <SheetHeader className="p-4 pe-14 border-b border-border flex flex-row items-center justify-between text-start" dir="rtl">
            <SheetTitle className="flex items-center gap-2.5">
              <PeyvandLogo size="sm" variant="adaptive" className="h-8 w-8" />
              <div>
                <span className="text-xs font-black text-foreground block">
                  دستیار هوشمند پیوند
                </span>
              </div>
            </SheetTitle>

            <div className="flex items-center gap-1.5 ms-auto">
              <Button
                size="sm"
                variant={showHistory ? "accent" : "ghost"}
                onClick={() => setShowHistory(!showHistory)}
                className="h-8 w-8 p-0 rounded-xl"
                title="تاریخچه گفتگوها"
                aria-label="تاریخچه گفتگوها"
              >
                <History className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleCreateNewSession}
                className="h-8 px-2.5 rounded-xl text-xs gap-1 font-bold"
                title="گفتگوی جدید"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">جدید</span>
              </Button>
            </div>
          </SheetHeader>

          {/* Session History View Drawer/Dropdown */}
          {showHistory && (
            <div className="border-b border-border bg-card animate-in fade-in-50 duration-200">
              <SessionHistorySelect
                sessions={sessions}
                activeSessionId={activeSessionId}
                onSelectSession={handleSelectSession}
                onCreateNewSession={handleCreateNewSession}
                onRenameSession={handleRenameSession}
                onDeleteSession={handleDeleteSession}
                loading={sessionsLoading}
              />
            </div>
          )}

          {/* Quick Prompts Bar */}
          <div className="p-2 border-b border-border/60 flex items-center gap-1.5 overflow-x-auto text-[10px] select-none">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleQuickPrompt("تسک های این ماه من رو نشون بده")}
              className="h-8 px-2.5 rounded-xl text-xs gap-1 whitespace-nowrap"
            >
              <Clock className="h-3 w-3 text-muted-foreground" />
              وظایف این ماه
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleQuickPrompt("سرنخ‌های جدید را نشان بده")}
              className="h-8 px-2.5 rounded-xl text-xs gap-1 whitespace-nowrap"
            >
              <Search className="h-3 w-3 text-muted-foreground" />
              سرنخ‌های جدید
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleQuickPrompt("گزارش درآمد و پایپ‌لاین فروش")}
              className="h-8 px-2.5 rounded-xl text-xs gap-1 whitespace-nowrap"
            >
              <BarChart3 className="h-3 w-3 text-muted-foreground" />
              آمار درآمد
            </Button>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-2 ${
                  msg.role === "user" ? "flex-row-reverse items-start" : "flex-row items-start"
                }`}
              >
                {msg.role === "assistant" && (
                  <div className="mt-1 flex-shrink-0">
                    <PeyvandLogo size="xs" variant="icon" className="h-6 w-6 rounded-full" />
                  </div>
                )}
                <div
                  className={`max-w-[85%] rounded-3xl p-3.5 text-xs leading-relaxed ${
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground font-bold rounded-br-sm"
                      : "bg-muted/50 text-foreground border border-border/70 rounded-bl-sm"
                  }`}
                >
                  {msg.role === "assistant" && msg.reasoning && (
                    <ReasoningTrace trace={msg.reasoning} />
                  )}

                  {(() => {
                    const isLongWithWidget =
                      msg.role === "assistant" &&
                      !!msg.widget &&
                      msg.text.length > 180;
                    const isExpanded = !!expandedTextIds[msg.id];
                    const shownText =
                      isLongWithWidget && !isExpanded
                        ? `${msg.text.slice(0, 180)}...`
                        : msg.text;
                    return (
                      <div>
                        <p className="whitespace-pre-wrap">{shownText}</p>
                        {isLongWithWidget && (
                          <Button
                            type="button"
                            variant="link"
                            size="sm"
                            onClick={() =>
                              setExpandedTextIds((prev) => ({
                                ...prev,
                                [msg.id]: !isExpanded,
                              }))
                            }
                            className="h-auto p-0 mt-1 text-[11px] font-bold text-primary"
                          >
                            {isExpanded ? "نمایش خلاصه" : "مشاهده متن کامل"}
                          </Button>
                        )}
                      </div>
                    );
                  })()}

                  {/* Dynamic Generative UI Widgets */}
                  {msg.widget === "TASK_LIST_CARD" && (
                    <div className="mt-2.5">
                      <TaskListCard
                        data={msg.data}
                        onCompleteTask={handleCompleteTask}
                      />
                    </div>
                  )}

                  {(msg.widget === "TASK_ACTION_CARD" || msg.widget === "APPROVAL_ACTION") && (
                    <div className="mt-2.5">
                      <TaskActionCard
                        data={msg.data}
                        onConfirm={(actionType, stagedParams) =>
                          handleConfirmAction(actionType, stagedParams, msg.id)
                        }
                        onCancel={() => handleCancelAction(msg.id)}
                      />
                    </div>
                  )}

                  {msg.widget === "LEAD_CARD" && (
                    <div className="mt-2.5">
                      <GenerativeLeadCardList
                        data={msg.data}
                        onConvertLead={handleConvertLeadPrompt}
                        onViewLead={() => handleNavigate("/leads")}
                      />
                    </div>
                  )}

                  {msg.widget === "LEAD_BATCH_CARD" && (
                    <div className="mt-2.5">
                      <LeadBatchCard
                        data={msg.data}
                        onConvertLead={handleConvertLeadPrompt}
                        onViewLead={() => handleNavigate("/leads")}
                      />
                    </div>
                  )}

                  {msg.widget === "ACCESS_RESTRICTED_CARD" && (
                    <div className="mt-2.5">
                      <AccessRestrictedCard data={msg.data} />
                    </div>
                  )}

                  {msg.widget === "PIPELINE_METRIC" && (
                    <div className="mt-2.5">
                      <GenerativeMetricWidget
                        data={msg.data}
                        onViewPipeline={() => handleNavigate("/pipeline")}
                      />
                    </div>
                  )}

                  {msg.widget === "DEAL_PIPELINE_CARD" && (
                    <div className="mt-2.5">
                      <DealPipelineCard
                        data={msg.data}
                        onViewDeal={(dealId) => handleNavigate(`/pipeline?dealId=${dealId}`)}
                        onUpdateDealStage={handleUpdateDealStagePrompt}
                      />
                    </div>
                  )}

                  {msg.widget === "CUSTOMER_SUMMARY_CARD" && (
                    <div className="mt-2.5">
                      <CustomerSummaryCard
                        data={msg.data}
                        onViewCustomerDossier={() => handleNavigate("/customers")}
                      />
                    </div>
                  )}

                  {msg.widget === "RECOMMENDATION_CARD" && (
                    <div className="mt-2.5">
                      <RecommendationCard
                        data={msg.data}
                        onActionClick={handleQuickPrompt}
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                <span>دستیار در حال تحلیل و آماده‌سازی پاسخ...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Form */}
          <form
            onSubmit={handleSendMessage}
            className="p-3 border-t border-border flex items-center gap-2"
          >
            <Input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="سوال یا دستور خود را بنویسید..."
              className="flex-1 h-11 rounded-2xl bg-muted/40 px-4 text-xs font-bold text-foreground"
            />
            <Button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="ارسال پیام"
              className="h-11 w-11 min-h-[44px] min-w-[44px] rounded-2xl bg-accent text-accent-foreground flex items-center justify-center hover:opacity-95 disabled:opacity-40 transition-opacity p-0"
            >
              <Send className="h-4 w-4 rotate-180" />
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
