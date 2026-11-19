"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Sparkles,
  X,
  Send,
  Bot,
  User as UserIcon,
  RefreshCw,
  HelpCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import {
  GenerativeActionCard,
  GenerativeLeadCardList,
  GenerativeMetricWidget,
} from "@/components/generative-ui/widgets";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  widget?: "LEAD_CARD" | "PIPELINE_METRIC" | "APPROVAL_ACTION" | null;
  data?: any;
}

export function AiAssistantDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "m-1",
      role: "assistant",
      text: "سلام! من دستیار هوشمند CRM پیوند هستم. چطور می‌توانم در مدیریت فروش، سرنخ‌ها و وظایف کمکتان کنم؟",
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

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
      const res: any = await apiFetch("/ai/chat", {
        method: "POST",
        body: JSON.stringify({ message: userText }),
      });

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: res.text,
        widget: res.widget,
        data: res.data,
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

  const handleQuickPrompt = (promptText: string) => {
    setInput(promptText);
  };

  return (
    <>
      {/* Floating Action Trigger Button (Constitution V trigger, wired from Shell) */}
      <button
        onClick={() => onOpenChange(true)}
        className="fixed bottom-6 end-6 z-40 h-14 w-14 rounded-full bg-accent text-accent-foreground flex items-center justify-center shadow-2xl hover:scale-105 active:scale-95 transition-all group"
        title="دستیار هوش مصنوعی پیوند"
      >
        <Sparkles className="h-6 w-6 group-hover:rotate-12 transition-transform" />
      </button>

      {/* Assistant Drawer Overlay */}
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-background/80 backdrop-blur-sm animate-in fade-in-0 duration-200">
          <div
            className="w-full max-w-md bg-card border-s border-border h-full flex flex-col shadow-2xl animate-in slide-in-from-right duration-300 font-vazirmatn text-right"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-2xl bg-accent text-accent-foreground flex items-center justify-center shadow-sm">
                  <Bot className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-xs font-black text-foreground">
                    دستیار هوشمند پیوند
                  </h3>
                  <span className="text-[10px] text-muted-foreground">
                    LangGraph + Generative UI
                  </span>
                </div>
              </div>

              <button
                onClick={() => onOpenChange(false)}
                className="h-8 w-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Quick Prompts Bar */}
            <div className="p-2 border-b border-border/60 flex items-center gap-1.5 overflow-x-auto text-[10px] select-none">
              <button
                onClick={() => handleQuickPrompt("سرنخ‌های جدید را نشان بده")}
                className="px-2.5 py-1 rounded-xl bg-muted/50 hover:bg-muted text-muted-foreground whitespace-nowrap"
              >
                🔍 سرنخ‌های جدید
              </button>
              <button
                onClick={() => handleQuickPrompt("گزارش درآمد و پایپ‌لاین فروش")}
                className="px-2.5 py-1 rounded-xl bg-muted/50 hover:bg-muted text-muted-foreground whitespace-nowrap"
              >
                📊 آمار درآمد
              </button>
              <button
                onClick={() => handleQuickPrompt("تسک پیگیری تماس با مشتری")}
                className="px-2.5 py-1 rounded-xl bg-muted/50 hover:bg-muted text-muted-foreground whitespace-nowrap"
              >
                ⏰ ثبت تسک
              </button>
            </div>

            {/* Messages Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === "user" ? "items-start" : "items-end"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-3xl p-3.5 text-xs leading-relaxed ${
                      msg.role === "user"
                        ? "bg-primary text-primary-foreground font-bold rounded-br-sm"
                        : "bg-muted/50 text-foreground border border-border/70 rounded-bl-sm"
                    }`}
                  >
                    {msg.text}

                    {/* Dynamic Generative UI Widgets */}
                    {msg.widget === "LEAD_CARD" && (
                      <div className="mt-2">
                        <GenerativeLeadCardList data={msg.data} />
                      </div>
                    )}

                    {msg.widget === "PIPELINE_METRIC" && (
                      <div className="mt-2">
                        <GenerativeMetricWidget data={msg.data} />
                      </div>
                    )}

                    {msg.widget === "APPROVAL_ACTION" && (
                      <div className="mt-2">
                        <GenerativeActionCard data={msg.data} />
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
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="سوال یا دستور خود را بنویسید..."
                className="flex-1 h-11 rounded-2xl border border-input bg-muted/40 px-4 text-xs font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="h-11 w-11 rounded-2xl bg-accent text-accent-foreground flex items-center justify-center hover:opacity-95 disabled:opacity-40 transition-opacity"
              >
                <Send className="h-4 w-4 rotate-180" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
