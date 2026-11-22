import { describe, it, expect, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import React from "react";
import {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
} from "../table";
import { Switch } from "../switch";

describe("shadcn Table primitive", () => {
  it("renders table with full semantic hierarchy including footer", () => {
    const { getByText, getByRole } = render(
      <Table>
        <TableCaption>فهرست کاربران</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>نام</TableHead>
            <TableHead>نقش</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>علی</TableCell>
            <TableCell>مدیر</TableCell>
          </TableRow>
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={2}>مجموع: ۱ کاربر</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    );

    expect(getByRole("table")).toBeTruthy();
    expect(getByText("فهرست کاربران")).toBeTruthy();
    expect(getByText("نام")).toBeTruthy();
    expect(getByText("علی")).toBeTruthy();
    expect(getByText("مجموع: ۱ کاربر")).toBeTruthy();
  });
});

describe("shadcn Switch primitive", () => {
  it("renders with role=switch and toggles uncontrolled state", () => {
    const handleChange = vi.fn();
    const { getByRole } = render(
      <Switch onCheckedChange={handleChange} aria-label="وضعیت فعال" />
    );

    const switchBtn = getByRole("switch");
    expect(switchBtn.getAttribute("aria-checked")).toBe("false");
    expect(switchBtn.getAttribute("data-state")).toBe("unchecked");

    fireEvent.click(switchBtn);
    expect(handleChange).toHaveBeenCalledWith(true);
    expect(switchBtn.getAttribute("aria-checked")).toBe("true");
    expect(switchBtn.getAttribute("data-state")).toBe("checked");

    fireEvent.click(switchBtn);
    expect(handleChange).toHaveBeenCalledWith(false);
    expect(switchBtn.getAttribute("aria-checked")).toBe("false");
  });

  it("handles controlled state accurately", () => {
    const handleChange = vi.fn();
    const { getByRole, rerender } = render(
      <Switch checked={false} onCheckedChange={handleChange} />
    );

    const switchBtn = getByRole("switch");
    expect(switchBtn.getAttribute("aria-checked")).toBe("false");

    fireEvent.click(switchBtn);
    expect(handleChange).toHaveBeenCalledWith(true);
    // Controlled value doesn't change unless prop updates
    expect(switchBtn.getAttribute("aria-checked")).toBe("false");

    rerender(<Switch checked={true} onCheckedChange={handleChange} />);
    expect(switchBtn.getAttribute("aria-checked")).toBe("true");
  });

  it("does not toggle when disabled", () => {
    const handleChange = vi.fn();
    const { getByRole } = render(
      <Switch disabled onCheckedChange={handleChange} />
    );

    const switchBtn = getByRole("switch");
    expect(switchBtn.hasAttribute("disabled")).toBe(true);

    fireEvent.click(switchBtn);
    expect(handleChange).not.toHaveBeenCalled();
    expect(switchBtn.getAttribute("aria-checked")).toBe("false");
  });

  it("toggles on Space and Enter keyboard keys", () => {
    const handleChange = vi.fn();
    const { getByRole } = render(<Switch onCheckedChange={handleChange} />);

    const switchBtn = getByRole("switch");
    fireEvent.keyDown(switchBtn, { key: "Enter" });
    expect(handleChange).toHaveBeenCalledWith(true);

    fireEvent.keyDown(switchBtn, { key: " " });
    expect(handleChange).toHaveBeenCalledWith(false);
  });

  it("renders hidden checkbox input when name prop is provided for form integration", () => {
    const { container, getByRole } = render(
      <Switch name="is_active" value="active" defaultChecked={true} />
    );

    const switchBtn = getByRole("switch");
    expect(switchBtn.getAttribute("aria-checked")).toBe("true");

    const hiddenInput = container.querySelector("input[type=checkbox]") as HTMLInputElement;
    expect(hiddenInput).toBeTruthy();
    expect(hiddenInput.name).toBe("is_active");
    expect(hiddenInput.value).toBe("active");
    expect(hiddenInput.checked).toBe(true);
  });
});
