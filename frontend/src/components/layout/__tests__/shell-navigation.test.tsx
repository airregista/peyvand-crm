import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";
import { Shell } from "../shell";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
}));

vi.mock("../notification-bell", () => ({
  NotificationBell: () => <div data-testid="notification-bell" />,
}));

vi.mock("@/components/shared/peyvand-logo", () => ({
  PeyvandLogo: () => <div data-testid="peyvand-logo" />,
}));

describe("Shell Navigation RBAC & Aria-Current (T049, T053)", () => {
  it("hides campaigns, automations, reporting, trash, and admin/users for sales_agent", () => {
    const agentUser = {
      fullName: "کارشناس تست",
      role: "sales_agent",
      phone: "09121111111",
    };

    render(
      <Shell user={agentUser}>
        <div>محتوای صفحه</div>
      </Shell>
    );

    // Visible for agent
    expect(screen.getAllByText("داشبورد").length).toBeGreaterThan(0);
    expect(screen.getAllByText("سرنخ‌ها (Leads)").length).toBeGreaterThan(0);
    expect(screen.getAllByText("مشتریان و شرکت‌ها").length).toBeGreaterThan(0);
    expect(screen.getAllByText("پایپ‌لاین معاملات").length).toBeGreaterThan(0);
    expect(screen.getAllByText("تقویم و وظایف").length).toBeGreaterThan(0);

    // Strictly hidden for agent
    expect(screen.queryByText("کمپین‌های پیامکی")).toBeNull();
    expect(screen.queryByText("اتومیشن‌ساز")).toBeNull();
    expect(screen.queryByText("گزارشات و عملکرد")).toBeNull();
    expect(screen.queryByText("سطل بازیافت")).toBeNull();
    expect(screen.queryByText("مدیریت کاربران")).toBeNull();
  });

  it("shows management links but hides admin/users for sales_manager", () => {
    const managerUser = {
      fullName: "مدیر فروش",
      role: "sales_manager",
      phone: "09122222222",
    };

    render(
      <Shell user={managerUser}>
        <div>محتوای صفحه</div>
      </Shell>
    );

    // Visible for manager
    expect(screen.getAllByText("کمپین‌های پیامکی").length).toBeGreaterThan(0);
    expect(screen.getAllByText("اتومیشن‌ساز").length).toBeGreaterThan(0);
    expect(screen.getAllByText("گزارشات و عملکرد").length).toBeGreaterThan(0);
    expect(screen.getAllByText("سطل بازیافت").length).toBeGreaterThan(0);

    // Strictly hidden for manager
    expect(screen.queryByText("مدیریت کاربران")).toBeNull();
  });

  it("shows all links including admin/users strictly for admin", () => {
    const adminUser = {
      fullName: "مدیر ارشد",
      role: "admin",
      phone: "09123333333",
    };

    render(
      <Shell user={adminUser}>
        <div>محتوای صفحه</div>
      </Shell>
    );

    expect(screen.getAllByText("مدیریت کاربران").length).toBeGreaterThan(0);
  });

  it("sets aria-current='page' on the active route link", () => {
    const adminUser = {
      fullName: "مدیر ارشد",
      role: "admin",
      phone: "09123333333",
    };

    render(
      <Shell user={adminUser}>
        <div>محتوای صفحه</div>
      </Shell>
    );

    const activeLinks = screen.getAllByRole("link", { current: "page" });
    expect(activeLinks.length).toBeGreaterThan(0);
    expect(activeLinks[0].getAttribute("href")).toBe("/dashboard");
  });
});
