import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import React from "react";
import { ShamsiDatePicker, stepJalaliMonth } from "../shamsi-date-picker";
import { jalaliDayInfo } from "@/lib/formatters";

describe("stepJalaliMonth (T021)", () => {
  it("clamps day 31 in Shahrivar to day 30 in Mehr", () => {
    // 2026-09-22 is 1405/06/31
    const shahrivar31 = new Date("2026-09-22T12:00:00Z");
    const info = jalaliDayInfo(shahrivar31);
    expect(info.month).toBe(6);
    expect(info.day).toBe(31);

    const nextMonth = stepJalaliMonth(shahrivar31, 1);
    const nextInfo = jalaliDayInfo(nextMonth);

    expect(nextInfo.year).toBe(info.year);
    expect(nextInfo.month).toBe(7); // Mehr
    expect(nextInfo.day).toBe(30); // Clamped from 31 to 30
  });

  it("handles transition across year boundary from Esfand to Farvardin", () => {
    // 2027-03-20 is 1405/12/29 (Esfand 29)
    const esfand29 = new Date("2027-03-20T12:00:00Z");
    const info = jalaliDayInfo(esfand29);
    expect(info.month).toBe(12);
    expect(info.day).toBe(29);

    const farvardin = stepJalaliMonth(esfand29, 1);
    const farvardinInfo = jalaliDayInfo(farvardin);

    expect(farvardinInfo.year).toBe(info.year + 1);
    expect(farvardinInfo.month).toBe(1); // Farvardin
    expect(farvardinInfo.day).toBe(29);
  });

  it("steps backward correctly across months", () => {
    // 2026-10-21 is 1405/07/29
    const mehr29 = new Date("2026-10-21T12:00:00Z");
    const prevMonth = stepJalaliMonth(mehr29, -1);
    const prevInfo = jalaliDayInfo(prevMonth);

    expect(prevInfo.month).toBe(6); // Shahrivar
    expect(prevInfo.day).toBe(29);
  });
});

describe("ShamsiDatePicker Component (T021, T023)", () => {
  it("renders placeholder and opens calendar popover on click", () => {
    const handleChange = vi.fn();
    render(
      <ShamsiDatePicker
        placeholder="انتخاب تاریخ تست"
        label="تاریخ قرارداد"
        onChange={handleChange}
      />
    );

    expect(screen.getByText("تاریخ قرارداد")).toBeTruthy();
    const trigger = screen.getByText("انتخاب تاریخ تست");
    expect(trigger).toBeTruthy();

    fireEvent.click(trigger);

    // Weekday headers should be visible
    expect(screen.getByText("ش")).toBeTruthy();
    expect(screen.getByText("ج")).toBeTruthy();
  });

  it("navigates next and previous months using true Jalali month steps", () => {
    const handleChange = vi.fn();
    // Starting on Shahrivar 31: 2026-09-22
    const initialDate = new Date("2026-09-22T12:00:00Z");

    render(
      <ShamsiDatePicker
        value={initialDate}
        onChange={handleChange}
      />
    );

    const trigger = screen.getByRole("button");
    fireEvent.click(trigger);

    // Initial month should contain Shahrivar
    expect(screen.getAllByText(/شهریور/).length).toBeGreaterThanOrEqual(1);

    // Click next month button
    const nextBtn = screen.getByTitle("ماه بعد");
    fireEvent.click(nextBtn);

    // Now should display Mehr without drifting
    expect(screen.getByText(/مهر/)).toBeTruthy();

    // Click previous month button -> back to Shahrivar
    const prevBtn = screen.getByTitle("ماه قبل");
    fireEvent.click(prevBtn);
    expect(screen.getAllByText(/شهریور/).length).toBeGreaterThanOrEqual(1);
  });
});
