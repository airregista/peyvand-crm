"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  UserPlus,
  Users,
  Kanban,
  Calendar as CalendarIcon,
  Send,
  BarChart3,
  Settings,
  Bell,
  Menu,
  X,
  LogOut,
  Sparkles,
  Sun,
  Moon,
  Trash2,
  Workflow,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { NotificationBell } from "./notification-bell";

interface ShellProps {
  children: React.ReactNode;
  user?: {
    fullName: string;
    role: string;
    phone: string;
  } | null;
  onLogout?: () => void;
  onOpenAiAssistant?: () => void;
}

const navItems = [
  { href: "/dashboard", label: "داشبورد", icon: LayoutDashboard },
  { href: "/leads", label: "سرنخ‌ها (Leads)", icon: UserPlus },
  { href: "/customers", label: "مشتریان و شرکت‌ها", icon: Users },
  { href: "/pipeline", label: "پایپ‌لاین معاملات", icon: Kanban },
  { href: "/calendar", label: "تقویم و وظایف", icon: CalendarIcon },
  { href: "/campaigns", label: "کمپین‌های پیامکی", icon: Send },
  { href: "/automations", label: "اتومیشن‌ساز", icon: Workflow },
  { href: "/reporting", label: "گزارشات و عملکرد", icon: BarChart3 },
  { href: "/trash", label: "سطل بازیافت", icon: Trash2 },
];

export function Shell({
  children,
  user = { fullName: "مدیر سیستم", role: "admin", phone: "09121234567" },
  onLogout,
  onOpenAiAssistant,
}: ShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  const toggleDarkMode = () => {
    setIsDark(!isDark);
    if (!isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const roleLabelMap: Record<string, string> = {
    admin: "مدیر سیستم",
    sales_manager: "مدیر فروش",
    sales_agent: "کارشناس فروش",
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-vazirmatn flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col justify-between w-72 shrink-0 h-screen sticky top-0 overflow-y-auto border-e border-border bg-card px-5 py-6 select-none">
        <div className="space-y-6">
          {/* Logo & Brand */}
          <Link href="/dashboard" className="flex items-center gap-3 px-2 hover:opacity-90 transition-opacity">
            <div className="h-10 w-10 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-black text-lg shadow-sm">
              پ
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base tracking-tight text-foreground">
                  پیوند CRM
                </span>
              </div>
              <p className="text-xs text-muted-foreground">سامانه جامع ارتباط با مشتریان</p>
            </div>
          </Link>

          {/* Nav Items */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname?.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all",
                    isActive
                      ? "bg-accent text-accent-foreground border-s-4 border-primary shadow-sm"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon className={cn("h-4 w-4", isActive ? "text-accent-foreground" : "text-muted-foreground")} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Profile & AI Assistant Button */}
        <div className="space-y-3 pt-4 border-t border-border">
          {/* AI Trigger button */}
          {onOpenAiAssistant && (
            <button
              onClick={onOpenAiAssistant}
              className="w-full min-h-[44px] flex items-center justify-start gap-2 px-3.5 py-2 rounded-2xl bg-gradient-to-r from-accent/20 to-accent/10 border border-accent/40 text-foreground hover:bg-accent/30 transition-all text-xs font-bold"
            >
              <Sparkles className="h-4 w-4 text-accent-foreground" />
              <span>دستیار هوش مصنوعی</span>
            </button>
          )}

          {/* User Profile Card */}
          <div className="p-3 rounded-2xl bg-muted/40 border border-border flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-black">
                {user?.fullName?.slice(0, 1) || "ک"}
              </div>
              <div className="text-right">
                <p className="text-xs font-bold text-foreground leading-tight">{user?.fullName}</p>
                <p className="text-[10px] text-muted-foreground">{roleLabelMap[user?.role || ""] || user?.role}</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={toggleDarkMode}
                className="h-8 w-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                title="تغییر پوسته"
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              {onLogout && (
                <button
                  onClick={onLogout}
                  className="h-8 w-8 rounded-full flex items-center justify-center text-destructive hover:bg-destructive/10 transition-colors"
                  title="خروج از حساب"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Navigation Drawer */}
      <aside
        className={cn(
          "fixed inset-y-0 start-0 z-50 w-72 bg-card border-e border-border p-5 flex flex-col justify-between transition-transform duration-300 lg:hidden",
          mobileMenuOpen ? "translate-x-0" : "translate-x-full"
        )}
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <Link
              href="/dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 hover:opacity-90 transition-opacity"
            >
              <div className="h-9 w-9 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-black text-base">
                پ
              </div>
              <span className="font-extrabold text-sm text-foreground">پیوند CRM</span>
            </Link>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="h-8 w-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-xs font-bold transition-all",
                    isActive
                      ? "bg-accent text-accent-foreground border-s-4 border-primary font-black"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-border space-y-3">
          <div className="p-3 rounded-2xl bg-muted/40 border border-border flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-foreground">{user?.fullName}</p>
              <p className="text-[10px] text-muted-foreground">{roleLabelMap[user?.role || ""] || user?.role}</p>
            </div>
            {onLogout && (
              <button
                onClick={onLogout}
                className="h-8 w-8 rounded-full flex items-center justify-center text-destructive hover:bg-destructive/10"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header (Desktop & Mobile) */}
        <header className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8 border-b border-border bg-card shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden h-10 w-10 rounded-2xl flex items-center justify-center text-foreground hover:bg-muted border border-border"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link
              href="/dashboard"
              className="flex items-center gap-2 hover:opacity-90 transition-opacity lg:hidden"
            >
              <div className="h-8 w-8 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-black text-xs">
                پ
              </div>
              <span className="font-extrabold text-sm text-foreground">پیوند CRM</span>
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <button
              onClick={toggleDarkMode}
              className="h-10 w-10 rounded-2xl flex items-center justify-center text-muted-foreground hover:text-foreground border border-border hover:bg-muted transition-colors"
              title="تغییر پوسته"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
