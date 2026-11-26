import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "../auth-context";

const mockApiFetch = vi.fn();
const mockApiLogout = vi.fn();
vi.mock("../api", () => ({
  apiFetch: (...args: any[]) => mockApiFetch(...args),
  logout: () => mockApiLogout(),
}));

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

describe("AuthContext logout cache isolation (T030)", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient();
    mockApiFetch.mockResolvedValue({
      id: "u-1",
      phone: "09123456789",
      full_name: "کاربر تستی",
      role: "admin",
      is_active: true,
    });
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );

  it("invokes queryClient.clear() upon user logout (T030)", async () => {
    // Populate cache with arbitrary queries
    queryClient.setQueryData(["customers", 1], [{ id: "c-1", name: "شرکت اول" }]);
    queryClient.setQueryData(["deals", "board"], { title: "بورد" });

    expect(queryClient.getQueryData(["customers", 1])).toBeDefined();
    expect(queryClient.getQueryData(["deals", "board"])).toBeDefined();

    let hookResult: any;
    await act(async () => {
      const { result } = renderHook(() => useAuth(), { wrapper });
      hookResult = result;
    });

    const clearSpy = vi.spyOn(queryClient, "clear");

    await act(async () => {
      hookResult.current.logout();
    });

    expect(mockApiLogout).toHaveBeenCalled();
    expect(clearSpy).toHaveBeenCalled();
    expect(queryClient.getQueryData(["customers", 1])).toBeUndefined();
    expect(queryClient.getQueryData(["deals", "board"])).toBeUndefined();
    expect(hookResult.current.user).toBeNull();
    expect(mockPush).toHaveBeenCalledWith("/login");
  });
});
