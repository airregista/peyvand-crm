import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import React from "react";
import { PeyvandLogo } from "../peyvand-logo";

describe("PeyvandLogo", () => {
  it("renders default adaptive variant with Persian alt text and role", () => {
    const { container } = render(<PeyvandLogo />);
    const svg = container.querySelector("svg");
    expect(svg).toBeTruthy();
    expect(svg?.getAttribute("role")).toBe("img");
    expect(svg?.getAttribute("aria-label")).toBe(
      "لوگوی نرم‌افزار مدیریت ارتباط با مشتری پیوند"
    );
    expect(container.querySelector("title")?.textContent).toBe(
      "لوگوی نرم‌افزار مدیریت ارتباط با مشتری پیوند"
    );
  });

  it("renders with custom sizes", () => {
    const { container, rerender } = render(<PeyvandLogo size="sm" />);
    let svg = container.querySelector("svg");
    expect(svg?.classList.contains("h-6")).toBe(true);
    expect(svg?.classList.contains("w-6")).toBe(true);
    expect(svg?.getAttribute("width")).toBe("24");
    expect(svg?.getAttribute("height")).toBe("24");

    rerender(<PeyvandLogo size="md" />);
    svg = container.querySelector("svg");
    expect(svg?.classList.contains("h-8")).toBe(true);
    expect(svg?.classList.contains("w-8")).toBe(true);
    expect(svg?.getAttribute("width")).toBe("32");
    expect(svg?.getAttribute("height")).toBe("32");

    rerender(<PeyvandLogo size="lg" />);
    svg = container.querySelector("svg");
    expect(svg?.classList.contains("h-10")).toBe(true);
    expect(svg?.classList.contains("w-10")).toBe(true);
    expect(svg?.getAttribute("width")).toBe("40");
    expect(svg?.getAttribute("height")).toBe("40");

    rerender(<PeyvandLogo size="xl" />);
    svg = container.querySelector("svg");
    expect(svg?.classList.contains("h-12")).toBe(true);
    expect(svg?.classList.contains("w-12")).toBe(true);
    expect(svg?.getAttribute("width")).toBe("48");
    expect(svg?.getAttribute("height")).toBe("48");
  });

  it("renders all color variants without crashing", () => {
    const variants = [
      "adaptive",
      "light",
      "dark",
      "mono-black",
      "mono-white",
      "icon",
    ] as const;

    for (const variant of variants) {
      const { container } = render(<PeyvandLogo variant={variant} />);
      const svg = container.querySelector("svg");
      expect(svg).toBeTruthy();
      expect(svg?.getAttribute("viewBox")).toBe("0 0 256 256");
    }
  });

  it("renders horizontal lockup with wordmark", () => {
    const { container } = render(<PeyvandLogo variant="horizontal" size="md" />);
    const svg = container.querySelector("svg");
    expect(svg).toBeTruthy();
    expect(svg?.getAttribute("viewBox")).toBe("0 0 540 160");
    expect(container.textContent).toContain("PEYVAND");
    expect(container.textContent).toContain("CLOUD CRM");
  });

  it("renders horizontal lockup when showWordmark is true", () => {
    const { container } = render(<PeyvandLogo showWordmark size="sm" />);
    const svg = container.querySelector("svg");
    expect(svg).toBeTruthy();
    expect(svg?.getAttribute("viewBox")).toBe("0 0 540 160");
    expect(container.textContent).toContain("PEYVAND");
  });

  it("supports custom className and props", () => {
    const { container } = render(
      <PeyvandLogo className="custom-test-class" data-testid="crm-logo" />
    );
    const svg = container.querySelector("svg");
    expect(svg?.classList.contains("custom-test-class")).toBe(true);
    expect(svg?.getAttribute("data-testid")).toBe("crm-logo");
  });
});
