import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { AccessRestrictedView } from "../access-restricted-view";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

describe("AccessRestrictedView Component (T050)", () => {
  it("renders default Persian title, description, and action button", () => {
    render(<AccessRestrictedView />);

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("دسترسی محدود شده است")).toBeTruthy();
    expect(
      screen.getByText("شما مجوز دسترسی به این بخش را ندارید. دسترسی به این امکانات نیازمند سطح کاربری بالاتر است.")
    ).toBeTruthy();
    expect(screen.getByText("بازگشت به پیشخوان")).toBeTruthy();
  });

  it("renders custom title, description, and handles navigation", () => {
    render(
      <AccessRestrictedView
        title="عدم دسترسی کارشناس"
        description="این بخش فقط برای مدیران قابل مشاهده است."
        actionText="رفتن به داشبورد"
        actionHref="/dashboard"
      />
    );

    expect(screen.getByText("عدم دسترسی کارشناس")).toBeTruthy();
    expect(screen.getByText("این بخش فقط برای مدیران قابل مشاهده است.")).toBeTruthy();

    const actionBtn = screen.getByText("رفتن به داشبورد");
    fireEvent.click(actionBtn);
    expect(mockPush).toHaveBeenCalledWith("/dashboard");
  });
});
