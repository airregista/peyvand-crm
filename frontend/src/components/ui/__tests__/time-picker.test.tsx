import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { TimePicker } from "../time-picker";

describe("TimePicker Component", () => {
  it("renders with given time formatted in Persian digits", () => {
    render(<TimePicker value="14:00" onChange={vi.fn()} />);
    expect(screen.getByText("۱۴:۰۰")).toBeTruthy();
  });

  it("opens popover on click and displays presets and columns", () => {
    render(<TimePicker value="14:00" onChange={vi.fn()} />);

    const trigger = screen.getByRole("button");
    fireEvent.click(trigger);

    expect(screen.getByText("تنظیم ساعت فعالیت")).toBeTruthy();
    expect(screen.getByText("۰۹:۰۰ (صبح)")).toBeTruthy();
    expect(screen.getByText("ساعت")).toBeTruthy();
    expect(screen.getByText("دقیقه")).toBeTruthy();
  });

  it("calls onChange when a quick preset is clicked and closes popover", () => {
    const handleChange = vi.fn();
    render(<TimePicker value="14:00" onChange={handleChange} />);

    fireEvent.click(screen.getByRole("button"));
    const presetBtn = screen.getByText("۰۹:۰۰ (صبح)");
    fireEvent.click(presetBtn);

    expect(handleChange).toHaveBeenCalledWith("09:00");
    expect(screen.queryByText("تنظیم ساعت فعالیت")).toBeNull();
  });

  it("calls onChange when an hour button is clicked", () => {
    const handleChange = vi.fn();
    render(<TimePicker value="14:00" onChange={handleChange} />);

    fireEvent.click(screen.getByRole("button"));
    const hourBtn = screen.getByText("۱۶:۰۰");
    fireEvent.click(hourBtn);

    expect(handleChange).toHaveBeenCalledWith("16:00");
  });

  it("calls onChange when a minute button is clicked", () => {
    const handleChange = vi.fn();
    render(<TimePicker value="14:00" onChange={handleChange} />);

    fireEvent.click(screen.getByRole("button"));
    const minuteBtn = screen.getByText("۳۰ دقیقه");
    fireEvent.click(minuteBtn);

    expect(handleChange).toHaveBeenCalledWith("14:30");
  });

  it("normalizes Persian digits typed in manual input", () => {
    const handleChange = vi.fn();
    render(<TimePicker value="14:00" onChange={handleChange} />);

    fireEvent.click(screen.getByRole("button"));
    const input = screen.getByPlaceholderText("مثال: ۱۴:۳۰");
    fireEvent.change(input, { target: { value: "۱۱:۴۵" } });

    const applyBtn = screen.getByText("تأیید");
    fireEvent.click(applyBtn);

    expect(handleChange).toHaveBeenCalledWith("11:45");
  });
});
