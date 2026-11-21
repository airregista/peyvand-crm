import { describe, it, expect } from "vitest";
import { statusLabelMap, priorityLabelMap, roleLabelMap } from "../label-maps";

describe("Label Maps", () => {
  it("provides correct Persian mappings for lead statuses", () => {
    expect(statusLabelMap.new).toEqual({ label: "جدید", variant: "accent" });
    expect(statusLabelMap.contacted).toEqual({ label: "تماس اولیه", variant: "secondary" });
    expect(statusLabelMap.qualified).toEqual({ label: "واجد شرایط", variant: "warning" });
    expect(statusLabelMap.converted).toEqual({ label: "تبدیل شده", variant: "success" });
    expect(statusLabelMap.lost).toEqual({ label: "رد شده", variant: "destructive" });
  });

  it("provides correct mappings for priorities", () => {
    expect(priorityLabelMap.urgent.label).toBe("فوری");
    expect(priorityLabelMap.high.label).toBe("بالا");
    expect(priorityLabelMap.medium.label).toBe("متوسط");
    expect(priorityLabelMap.low.label).toBe("پایین");
  });

  it("provides correct Persian mappings for user roles", () => {
    expect(roleLabelMap.admin).toBe("مدیر سیستم");
    expect(roleLabelMap.sales_manager).toBe("مدیر فروش");
    expect(roleLabelMap.sales_agent).toBe("کارشناس فروش");
  });
});
