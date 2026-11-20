"use client";

import * as React from "react";

export type ToastVariant = "default" | "success" | "destructive";

export interface ToastOptions {
  title: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
}

export interface ToastItem extends ToastOptions {
  id: string;
}

type ToastListener = (toasts: ToastItem[]) => void;

let toasts: ToastItem[] = [];
const listeners: Set<ToastListener> = new Set();

function emit() {
  for (const listener of listeners) {
    listener([...toasts]);
  }
}

export function toast(options: ToastOptions) {
  const id = Math.random().toString(36).substring(2, 9);
  const duration = options.duration ?? 4000;
  const item: ToastItem = { ...options, id };

  // Keep max 5 toasts visible
  toasts = [item, ...toasts].slice(0, 5);
  emit();

  if (duration > 0) {
    setTimeout(() => {
      dismissToast(id);
    }, duration);
  }

  return id;
}

export function dismissToast(id?: string) {
  if (id) {
    toasts = toasts.filter((t) => t.id !== id);
  } else {
    toasts = [];
  }
  emit();
}

export function useToast() {
  const [activeToasts, setActiveToasts] = React.useState<ToastItem[]>(toasts);

  React.useEffect(() => {
    listeners.add(setActiveToasts);
    return () => {
      listeners.delete(setActiveToasts);
    };
  }, []);

  return {
    toasts: activeToasts,
    toast,
    dismiss: dismissToast,
  };
}
