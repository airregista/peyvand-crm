"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Shell } from "@/components/layout/shell";
import { AiAssistantDrawer } from "@/components/assistant/ai-assistant-drawer";
import { useAuth } from "@/lib/auth-context";
import { sanitizeNextPath } from "@/lib/api";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const router = useRouter();
  const [aiAssistantOpen, setAiAssistantOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const current =
        typeof window !== "undefined"
          ? `${window.location.pathname}${window.location.search || ""}`
          : "";
      const safeNext = sanitizeNextPath(current);
      router.replace(safeNext ? `/login?next=${encodeURIComponent(safeNext)}` : "/login");
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center bg-background text-foreground font-vazirmatn"
        dir="rtl"
      >
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground">در حال بارگذاری اطلاعات حساب کاربری...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <Shell user={user} onLogout={logout} onOpenAiAssistant={() => setAiAssistantOpen(true)}>
      {children}
      <AiAssistantDrawer open={aiAssistantOpen} onOpenChange={setAiAssistantOpen} />
    </Shell>
  );
}
