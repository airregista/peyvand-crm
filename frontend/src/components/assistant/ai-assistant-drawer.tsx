"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Sparkles,
  X,
  Send,
  User as UserIcon,
  RefreshCw,
  HelpCircle,
  Search,
  BarChart3,
  Clock,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { PeyvandLogo } from "@/components/shared/peyvand-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
      <Button
        variant="ghost"
        size="icon"
        onClick={() => onOpenChange(true)}
        className="fixed bottom-6 end-6 z-40 h-14 w-14 rounded-full bg-accent text-accent-foreground flex items-center justify-center shadow-2xl hover:scale-105 active:scale-95 group"
        title="دستیار هوش مصنوعی پیوند"
      >
        <Sparkles className="h-6 w-6 group-hover:rotate-12 transition-transform" />
      </Button>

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
                <PeyvandLogo size="sm" variant="adaptive" className="h-8 w-8" />
                <div>
                  <h3 className="text-xs font-black text-foreground">
                    دستیار هوشمند پیوند
                  </h3>
                  <span className="text-[10px] text-muted-foreground">
                    LangGraph + Generative UI
                  </span>
                </div>
              </div>

              <Button
                variant="ghost"
                size="icon"
                onClick={() => onOpenChange(false)}
                className="h-11 w-11 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted"
                aria-label="بستن"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Quick Prompts Bar */}
            <div className="p-2 border-b border-border/60 flex items-center gap-1.5 overflow-x-auto text-[10px] select-none">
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
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleQuickPrompt("تسک پیگیری تماس با مشتری")}
                className="h-8 px-2.5 rounded-xl text-xs gap-1 whitespace-nowrap"
              >
                <Clock className="h-3 w-3 text-muted-foreground" />
                ثبت تسک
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
                className="h-11 w-11 min-h-[44px] min-w-[44px] rounded-2xl bg-accent text-accent-foreground flex items-center justify-center hover:opacity-95 disabled:opacity-40 transition-opacity p-0"
              >
                <Send className="h-4 w-4 rotate-180" />
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
