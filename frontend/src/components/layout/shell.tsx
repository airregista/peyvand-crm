"use client";

import React, { useEffect, useState } from "react";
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
  Menu,
  X,
  LogOut,
  Sparkles,
  Sun,
  Moon,
  Trash2,
  Workflow,
  UserCog,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { NotificationBell } from "./notification-bell";
import { PeyvandLogo } from "@/components/shared/peyvand-logo";
import { roleLabelMap } from "@/lib/label-maps";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

interface ShellProps {
  children: React.ReactNode;
  user?: {
    fullName?: string;
    role?: string;
    phone?: string;
  } | null;
  onLogout?: () => void;
  onOpenAiAssistant?: () => void;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: string[];
}

const navItems: NavItem[] = [
  { href: "/dashboard", label: "داشبورد", icon: LayoutDashboard },
  { href: "/leads", label: "سرنخ‌ها (Leads)", icon: UserPlus },
  { href: "/customers", label: "مشتریان و شرکت‌ها", icon: Users },
  { href: "/pipeline", label: "پایپ‌لاین معاملات", icon: Kanban },
  { href: "/calendar", label: "تقویم و وظایف", icon: CalendarIcon },
  { href: "/campaigns", label: "کمپین‌های پیامکی", icon: Send, roles: ["admin", "sales_manager"] },
  { href: "/automations", label: "اتومیشن‌ساز", icon: Workflow, roles: ["admin", "sales_manager"] },
  { href: "/reporting", label: "گزارشات و عملکرد", icon: BarChart3, roles: ["admin", "sales_manager"] },
  { href: "/trash", label: "سطل بازیافت", icon: Trash2, roles: ["admin", "sales_manager"] },
  { href: "/admin/users", label: "مدیریت کاربران", icon: UserCog, roles: ["admin"] },
  { href: "/admin/settings", label: "تنظیمات سامانه", icon: Settings, roles: ["admin"] },
];

const THEME_STORAGE_KEY = "peyvand_theme";

export function Shell({
  children,
  user = null,
  onLogout,
  onOpenAiAssistant,
}: ShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      const dark = saved === "dark";
      setIsDark(dark);
      document.documentElement.classList.toggle("dark", dark);
    } catch {
      // ignore storage errors
    }
  }, []);

  const visibleNavItems = navItems.filter((item) => {
    if (!item.roles) return true;
    if (!user?.role) return false;
    return item.roles.includes(user.role);
  });

  const toggleDarkMode = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-vazirmatn flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col justify-between w-72 shrink-0 h-screen sticky top-0 overflow-y-auto border-e border-border bg-card px-5 py-6 select-none">
        <div className="space-y-6">
          {/* Logo & Brand */}
          <Link href="/dashboard" className="flex items-center gap-3 px-2 hover:opacity-90 transition-opacity">
            <PeyvandLogo size="md" variant="adaptive" />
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
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname?.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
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
            <Button
              variant="ghost"
              onClick={onOpenAiAssistant}
              className="w-full min-h-[44px] flex items-center justify-start gap-2 px-3.5 py-2 rounded-2xl bg-gradient-to-r from-accent/20 to-accent/10 border border-accent/40 text-foreground hover:bg-accent/30 text-xs font-bold"
            >
              <Sparkles className="h-4 w-4 text-accent-foreground" />
              <span>دستیار هوش مصنوعی</span>
            </Button>
          )}

          {/* User Profile Card */}
          {user ? (
            <div className="p-3 rounded-2xl bg-muted/40 border border-border flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-black">
                  {user.fullName?.slice(0, 1) || "ک"}
                </div>
                <div className="text-start">
                  <p className="text-xs font-bold text-foreground leading-tight">{user.fullName || "کاربر"}</p>
                  <p className="text-[10px] text-muted-foreground">{roleLabelMap[user.role || ""] || user.role}</p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={toggleDarkMode}
                  className="h-8 w-8 min-h-[32px] rounded-full"
                  title="تغییر پوسته"
                  aria-label="تغییر پوسته"
                >
                  {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </Button>
                {onLogout && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onLogout}
                    className="h-8 w-8 min-h-[32px] rounded-full text-destructive hover:bg-destructive/10 hover:text-destructive"
                    title="خروج از حساب"
                    aria-label="خروج از حساب"
                  >
                    <LogOut className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-2xl bg-muted/40 border border-border flex items-center justify-between text-muted-foreground text-xs">
              <span>در حال بارگذاری...</span>
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleDarkMode}
                className="h-8 w-8 min-h-[32px] rounded-full"
                title="تغییر پوسته"
                aria-label="تغییر پوسته"
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer via Sheet */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="right" className="w-72 p-5 font-vazirmatn flex flex-col justify-between">
          <div className="space-y-5">
            <SheetHeader className="pb-4 border-b border-border text-start">
              <SheetTitle className="flex items-center gap-2.5">
                <Link
                  href="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2.5 hover:opacity-90 transition-opacity"
                >
                  <PeyvandLogo size="sm" variant="adaptive" />
                  <span className="font-extrabold text-sm text-foreground">پیوند CRM</span>
                </Link>
              </SheetTitle>
            </SheetHeader>

            <nav className="space-y-1">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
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
            <div className="flex flex-col gap-2">
              {onOpenAiAssistant && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAiAssistant();
                  }}
                  className="w-full min-h-[44px] flex items-center justify-start gap-2 px-3.5 py-2 rounded-2xl bg-gradient-to-r from-accent/20 to-accent/10 border border-accent/40 text-foreground hover:bg-accent/30 text-xs font-bold"
                >
                  <Sparkles className="h-4 w-4 text-accent-foreground" />
                  <span>دستیار هوش مصنوعی</span>
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={toggleDarkMode}
                aria-label="تغییر پوسته"
                className="w-full min-h-[44px] flex items-center justify-start gap-2 px-3.5 py-2 rounded-2xl text-xs font-bold"
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                <span>{isDark ? "پوسته روشن" : "پوسته تیره"}</span>
              </Button>
            </div>

            {user ? (
              <div className="p-3 rounded-2xl bg-muted/40 border border-border flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-foreground">{user.fullName || "کاربر"}</p>
                  <p className="text-[10px] text-muted-foreground">{roleLabelMap[user.role || ""] || user.role}</p>
                </div>
                {onLogout && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onLogout}
                    className="min-h-[44px] min-w-[44px] rounded-full text-destructive hover:bg-destructive/10"
                    aria-label="خروج از حساب"
                  >
                    <LogOut className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ) : (
              <div className="p-3 rounded-2xl bg-muted/40 border border-border text-xs text-muted-foreground">
                در حال بارگذاری...
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header (Desktop & Mobile) */}
        <header className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8 border-b border-border bg-card shrink-0">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-h-[44px] min-w-[44px]"
              aria-label="منوی ناوبری"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <Link
              href="/dashboard"
              className="flex items-center gap-2 hover:opacity-90 transition-opacity lg:hidden min-h-[44px] min-w-[44px] p-2"
            >
              <PeyvandLogo size="sm" variant="adaptive" />
              <span className="font-extrabold text-sm text-foreground">پیوند CRM</span>
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <Button
              variant="outline"
              size="icon"
              onClick={toggleDarkMode}
              className="min-h-[44px] min-w-[44px]"
              title="تغییر پوسته"
              aria-label="تغییر پوسته"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
