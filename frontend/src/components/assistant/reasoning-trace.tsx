"use client";

import React, { useState } from "react";
import { BrainCircuit, ChevronDown, Sparkles } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

interface ReasoningTraceProps {
  trace: string;
  className?: string;
}

export function ReasoningTrace({ trace, className }: ReasoningTraceProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (!trace || !trace.trim()) {
    return null;
  }

  const lines = trace
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
      className={cn("w-full font-vazirmatn text-right mb-2", className)}
      dir="rtl"
    >
      <CollapsibleTrigger
        className="w-full flex items-center justify-between p-2 px-3 rounded-xl bg-muted/40 hover:bg-muted/70 border border-border/60 text-muted-foreground hover:text-foreground text-[11px] font-medium transition-all group select-none cursor-pointer"
      >
        <div className="flex items-center gap-1.5">
          <BrainCircuit className="h-3.5 w-3.5 text-accent-foreground/80 group-hover:text-accent-foreground" />
          <span>فرآیند استدلال و تصمیم‌گیری</span>
        </div>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 transition-transform duration-200 text-muted-foreground",
            isOpen && "rotate-180"
          )}
        />
      </CollapsibleTrigger>

      <CollapsibleContent className="mt-1.5 p-3 rounded-xl bg-card border border-border/80 shadow-sm space-y-2 text-xs leading-relaxed animate-in fade-in-50 duration-200">
        <div className="flex items-center gap-1.5 text-[10px] font-bold text-accent-foreground/90 border-b border-border/40 pb-1.5">
          <Sparkles className="h-3 w-3" />
          <span>ردپای تصمیم‌گیری چرخه ReAct (LangGraph):</span>
        </div>

        <div className="space-y-1.5 text-[11px] text-muted-foreground">
          {lines.map((line, idx) => (
            <div key={idx} className="flex items-start gap-1.5">
              <span className="text-accent-foreground/70 shrink-0 font-bold">•</span>
              <span className="text-foreground/90">{line}</span>
            </div>
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
