import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { AutomationFlowCanvas } from "../automation-flow-canvas";
import { AutomationDetailSheet } from "../automation-detail-sheet";

describe("Automation Flow Canvas", () => {
  it("renders trigger, condition, and actions with zero external deps", () => {
    const testRule = {
      id: "rule-123",
      name: "تغییر مرحله و ثبت تسک",
      event_trigger: "on_deal_stage_changed",
      conditions: {
        field: "value",
        op: ">",
        value: 50000000,
      },
      actions: [
        { type: "change_stage", stage_id: "stage-won-id" },
        { type: "create_task", title: "تماس پیگیری معامله با {نام}", activity_type: "call", offset_days: 2 },
      ],
      is_active: true,
      execution_count: 5,
    };

    const { container } = render(<AutomationFlowCanvas rule={testRule} />);

    // Trigger check — Persian primary label + secondary technical key (FR-014)
    expect(container.textContent).toContain("تغییر مرحله معامله");
    expect(container.textContent).toContain("on_deal_stage_changed");

    // Condition check with operator >
    expect(container.textContent).toContain("بزرگتر از (>)");
    expect(container.textContent).toContain("50000000");

    // Actions check — Persian primary labels + secondary technical keys (FR-014)
    expect(container.textContent).toContain("تغییر خودکار مرحله معامله");
    expect(container.textContent).toContain("change_stage");
    expect(container.textContent).toContain("ایجاد وظیفه خودکار");
    expect(container.textContent).toContain("create_task");
    expect(container.textContent).toContain("تماس پیگیری معامله با {نام}");

    // Connectors check (SVG arrows)
    const svgs = container.querySelectorAll("svg");
    expect(svgs.length).toBeGreaterThanOrEqual(2);
  });

  it("renders fallback message when rule has no conditions", () => {
    const ruleWithoutCond = {
      name: "ارسال پیامک بدون شرط",
      event_trigger: "on_lead_created",
      conditions: {},
      actions: [{ type: "send_sms", message: "خوش آمدید" }],
      is_active: true,
    };

    const { container } = render(<AutomationFlowCanvas rule={ruleWithoutCond} />);
    expect(container.textContent).toContain("بدون شرط اضافه");
    expect(container.textContent).toContain("ارسال خودکار پیامک");
  });
});

describe("Automation Detail Sheet", () => {
  const testRule = {
    id: "rule-456",
    name: "قانون جزئیات تستی",
    event_trigger: "on_customer_created",
    conditions: { field: "source", op: "contains", value: "وب" },
    actions: [{ type: "send_sms", message: "سلام {نام}" }],
    is_active: true,
    execution_count: 12,
  };

  it("renders drawer with 3-layer recursion safeguard and metadata when open", async () => {
    const onClose = vi.fn();
    const onToggle = vi.fn();
    const onEdit = vi.fn();
    const onDuplicate = vi.fn();
    const onDelete = vi.fn();

    render(
      <AutomationDetailSheet
        rule={testRule}
        isOpen={true}
        onClose={onClose}
        onToggleActive={onToggle}
        onEdit={onEdit}
        onDuplicate={onDuplicate}
        onDelete={onDelete}
      />
    );

    // Radix Sheet renders into a portal, so assert against the document body
    expect(document.body.textContent).toContain("قانون جزئیات تستی");
    expect(document.body.textContent).toContain("محافظت ۳ لایه‌ای در برابر حلقه نامتناهی");
    expect(document.body.textContent).toContain("rule-456");

    // FR-012: exactly one close (X) control — the built-in SheetContent close button
    const closeButtons = screen.getAllByRole("button", { name: /بستن/i });
    expect(closeButtons.length).toBe(1);

    // Buttons exist and trigger callbacks
    const editBtn = screen.getByRole("button", { name: /ویرایش قانون/i });
    fireEvent.click(editBtn);
    expect(onEdit).toHaveBeenCalledWith(testRule);

    const dupBtn = screen.getByRole("button", { name: /کپی \/ تکثیر/i });
    fireEvent.click(dupBtn);
    expect(onDuplicate).toHaveBeenCalledWith(testRule);
  });

  it("does not render when isOpen is false", () => {
    const { container } = render(
      <AutomationDetailSheet
        rule={testRule}
        isOpen={false}
        onClose={vi.fn()}
        onToggleActive={vi.fn()}
        onEdit={vi.fn()}
        onDuplicate={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(container.firstChild).toBeNull();
  });
});
