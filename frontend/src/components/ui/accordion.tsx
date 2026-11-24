"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface AccordionContextValue {
  value?: string | string[];
  onValueChange: (value: string) => void;
  type: "single" | "multiple";
  collapsible?: boolean;
}

const AccordionContext = React.createContext<AccordionContextValue | null>(null);

export interface AccordionProps extends React.HTMLAttributes<HTMLDivElement> {
  type?: "single" | "multiple";
  value?: string | string[];
  defaultValue?: string | string[];
  onValueChange?: (value: any) => void;
  collapsible?: boolean;
}

const Accordion = React.forwardRef<HTMLDivElement, AccordionProps>(
  (
    {
      type = "single",
      value: controlledValue,
      defaultValue,
      onValueChange,
      collapsible = true,
      className,
      children,
      ...props
    },
    ref
  ) => {
    const [uncontrolledValue, setUncontrolledValue] = React.useState<string | string[]>(
      defaultValue ?? (type === "multiple" ? [] : "")
    );
    const isControlled = controlledValue !== undefined;
    const value = isControlled ? controlledValue : uncontrolledValue;

    const handleValueChange = React.useCallback(
      (itemValue: string) => {
        let nextValue: string | string[];
        if (type === "multiple") {
          const currentList = Array.isArray(value) ? value : [];
          nextValue = currentList.includes(itemValue)
            ? currentList.filter((v) => v !== itemValue)
            : [...currentList, itemValue];
        } else {
          nextValue = value === itemValue ? (collapsible ? "" : itemValue) : itemValue;
        }

        if (!isControlled) {
          setUncontrolledValue(nextValue);
        }
        onValueChange?.(nextValue);
      },
      [collapsible, isControlled, onValueChange, type, value]
    );

    return (
      <AccordionContext.Provider value={{ value, onValueChange: handleValueChange, type, collapsible }}>
        <div ref={ref} className={cn("w-full space-y-1.5", className)} {...props}>
          {children}
        </div>
      </AccordionContext.Provider>
    );
  }
);
Accordion.displayName = "Accordion";

interface AccordionItemContextValue {
  value: string;
}

const AccordionItemContext = React.createContext<AccordionItemContextValue | null>(null);

export interface AccordionItemProps extends React.HTMLAttributes<HTMLDivElement> {
  value: string;
}

const AccordionItem = React.forwardRef<HTMLDivElement, AccordionItemProps>(
  ({ value, className, children, ...props }, ref) => {
    return (
      <AccordionItemContext.Provider value={{ value }}>
        <div ref={ref} className={cn("border-b border-border/60", className)} {...props}>
          {children}
        </div>
      </AccordionItemContext.Provider>
    );
  }
);
AccordionItem.displayName = "AccordionItem";

export interface AccordionTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {}

const AccordionTrigger = React.forwardRef<HTMLButtonElement, AccordionTriggerProps>(
  ({ className, children, ...props }, ref) => {
    const accordion = React.useContext(AccordionContext);
    const item = React.useContext(AccordionItemContext);

    const isOpen = accordion?.type === "multiple"
      ? Array.isArray(accordion.value) && item ? accordion.value.includes(item.value) : false
      : item && accordion?.value === item.value;

    return (
      <div className="flex">
        <button
          type="button"
          ref={ref}
          onClick={() => item && accordion?.onValueChange(item.value)}
          className={cn(
            "flex flex-1 items-center justify-between py-3 font-semibold text-xs transition-all hover:underline [&[data-state=open]>svg]:rotate-180",
            className
          )}
          data-state={isOpen ? "open" : "closed"}
          {...props}
        >
          {children}
          <ChevronDown className="h-4 w-4 shrink-0 transition-transform duration-200 text-muted-foreground" />
        </button>
      </div>
    );
  }
);
AccordionTrigger.displayName = "AccordionTrigger";

export interface AccordionContentProps extends React.HTMLAttributes<HTMLDivElement> {}

const AccordionContent = React.forwardRef<HTMLDivElement, AccordionContentProps>(
  ({ className, children, ...props }, ref) => {
    const accordion = React.useContext(AccordionContext);
    const item = React.useContext(AccordionItemContext);

    const isOpen = accordion?.type === "multiple"
      ? Array.isArray(accordion.value) && item ? accordion.value.includes(item.value) : false
      : item && accordion?.value === item.value;

    if (!isOpen) {
      return null;
    }

    return (
      <div
        ref={ref}
        className={cn("overflow-hidden text-xs pb-3 pt-0 animate-in fade-in-50 duration-200", className)}
        data-state="open"
        {...props}
      >
        {children}
      </div>
    );
  }
);
AccordionContent.displayName = "AccordionContent";

export { Accordion, AccordionItem, AccordionTrigger, AccordionContent };
