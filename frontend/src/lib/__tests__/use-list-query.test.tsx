import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useListQuery } from "../use-list-query";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, page_size: 10, pages: 1 }),
}));

describe("useListQuery (T020)", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  it("resets page to 1 when search term changes", async () => {
    const { result, rerender } = renderHook(
      ({ filters }) => useListQuery<any>("/leads", filters),
      {
        wrapper,
        initialProps: { filters: { status: "new" } },
      }
    );

    // Advance to page 3
    act(() => {
      result.current.setPage(3);
    });
    expect(result.current.page).toBe(3);

    // Change search term
    act(() => {
      result.current.setSearch("تست");
    });

    // Page should automatically reset to 1
    expect(result.current.page).toBe(1);
  });

  it("resets page to 1 when extraFilters change", async () => {
    const { result, rerender } = renderHook(
      ({ filters }) => useListQuery<any>("/leads", filters),
      {
        wrapper,
        initialProps: { filters: { status: "new" } },
      }
    );

    // Advance to page 2
    act(() => {
      result.current.setPage(2);
    });
    expect(result.current.page).toBe(2);

    // Change filter props
    rerender({ filters: { status: "contacted" } });

    expect(result.current.page).toBe(1);
  });
});
