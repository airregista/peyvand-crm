import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AdminUsersPage from "../page";

const mockApiFetch = vi.fn();
vi.mock("@/lib/api", () => ({
  apiFetch: (...args: any[]) => mockApiFetch(...args),
  getApiErrorMessage: vi.fn((err, fallback) => err?.detail || fallback),
}));

let mockUser: any = { id: "admin-1", role: "admin", fullName: "مدیر ارشد" };
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    user: mockUser,
  }),
}));

vi.mock("@/lib/use-toast", () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
}

describe("AdminUsersPage (T052)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser = { id: "admin-1", role: "admin", fullName: "مدیر ارشد" };
  });

  it("renders AccessRestrictedView if user is not admin", () => {
    mockUser = { id: "agent-1", role: "sales_agent", fullName: "کارشناس" };

    renderWithClient(<AdminUsersPage />);

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("دسترسی محدود شده است")).toBeTruthy();
    expect(
      screen.getByText("بخش مدیریت کاربران و سطوح دسترسی منحصراً در اختیار مدیر ارشد سیستم است.")
    ).toBeTruthy();
  });

  it("renders user table and details when accessed by admin", async () => {
    const mockUsers = [
      {
        id: "admin-1",
        phone: "09121111111",
        full_name: "مدیر ارشد سیستم",
        email: "admin@peyvand.ir",
        role: "admin",
        is_active: true,
      },
      {
        id: "user-2",
        phone: "09122222222",
        full_name: "کارشناس فروش نمونه",
        email: "agent@peyvand.ir",
        role: "sales_agent",
        is_active: true,
      },
    ];
    mockApiFetch.mockResolvedValueOnce(mockUsers);

    renderWithClient(<AdminUsersPage />);

    await waitFor(() => {
      expect(screen.getByText("مدیریت کاربران و سطوح دسترسی")).toBeTruthy();
      expect(screen.getAllByText("مدیر ارشد سیستم").length).toBeGreaterThan(0);
      expect(screen.getAllByText("کارشناس فروش نمونه").length).toBeGreaterThan(0);
    });

    // Check that current admin row displays "شما" badge
    expect(screen.getAllByText("شما").length).toBeGreaterThan(0);
  });
});
