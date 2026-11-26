import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AdminUsersPage from "../page";
import { EditUserQuotaDialog } from "@/components/analytics/edit-user-quota-dialog";

const mockApiFetch = vi.fn();
vi.mock("@/lib/api", () => ({
  apiFetch: (...args: any[]) => mockApiFetch(...args),
  getApiErrorMessage: vi.fn((err, fallback) => err?.detail || err?.message || fallback),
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

function renderWithClient(ui: React.ReactElement, client?: QueryClient) {
  const queryClient =
    client ??
    new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    ),
  };
}

describe("AdminUsersPage & EditUserQuotaDialog (T006, T047, T057)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser = { id: "admin-1", role: "admin", fullName: "مدیر ارشد" };
  });

  it("renders AccessRestrictedView if user is not admin", () => {
    mockUser = { id: "agent-1", role: "sales_agent", fullName: "کارشناس" };

    renderWithClient(<AdminUsersPage />);

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("دسترسی محدود شده است")).toBeTruthy();
  });

  it("renders paginated user table, counts, and handles 409 dependency error inline on delete", async () => {
    mockApiFetch.mockImplementation((url: string, init?: any) => {
      if (url.startsWith("/auth/users?") && (!init || init.method === undefined)) {
        return Promise.resolve({
          items: [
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
          ],
          total: 25,
          page: 1,
          page_size: 20,
          total_pages: 2,
          counts: { active: 22, pending: 3 },
        });
      }
      if (url === "/auth/users/user-2" && init?.method === "DELETE") {
        return Promise.reject({
          status: 409,
          detail: "حذف کاربر ممکن نیست: این کاربر دارای ۲ سرنخ، ۱ معامله است.",
        });
      }
      return Promise.resolve({});
    });

    renderWithClient(<AdminUsersPage />);

    await waitFor(() => {
      expect(screen.getByText("مدیریت کاربران و سطوح دسترسی")).toBeTruthy();
      expect(screen.getAllByText("کارشناس فروش نمونه").length).toBeGreaterThan(0);
      expect(screen.getByText(/۲۲ فعال/)).toBeTruthy();
      expect(screen.getByText(/۳ در انتظار تایید/)).toBeTruthy();
    });

    // Pagination footer should appear because total_pages === 2
    expect(screen.getByText(/مجموع ۲۵ کاربر/)).toBeTruthy();

    // Open delete confirmation for user-2
    const deleteButtons = screen.getAllByLabelText("حذف کاربر کارشناس فروش نمونه");
    fireEvent.click(deleteButtons[0]);

    expect(
      screen.getByText(/آیا از حذف حساب کاربری «کارشناس فروش نمونه» اطمینان دارید؟/)
    ).toBeTruthy();

    // Confirm delete -> 409 error must stay visible inside AlertDialog
    const confirmBtn = screen.getAllByRole("button", { name: "حذف کاربر" })[0];
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(
        screen.getByText("حذف کاربر ممکن نیست: این کاربر دارای ۲ سرنخ، ۱ معامله است.")
      ).toBeTruthy();
    });
  });

  it("creates a new user via افزودن کاربر dialog (FR-037)", async () => {
    mockApiFetch.mockImplementation((url: string, init?: any) => {
      if (url.startsWith("/auth/users?") && !init) {
        return Promise.resolve({
          items: [],
          total: 0,
          page: 1,
          page_size: 20,
          total_pages: 1,
          counts: { active: 1, pending: 0 },
        });
      }
      if (url === "/auth/users" && init?.method === "POST") {
        return Promise.resolve({
          id: "user-new",
          phone: "09129998877",
          full_name: "سارا کریمی",
          role: "sales_agent",
          is_active: true,
        });
      }
      return Promise.resolve({});
    });

    renderWithClient(<AdminUsersPage />);

    fireEvent.click(screen.getByRole("button", { name: /افزودن کاربر/ }));

    fireEvent.change(screen.getByLabelText(/نام و نام خانوادگی/), {
      target: { value: "سارا کریمی" },
    });
    const phoneInput = screen.getByPlaceholderText("۰۹۱۲۳۴۵۶۷۸۹");
    fireEvent.change(phoneInput, { target: { value: "09129998877" } });

    fireEvent.click(screen.getByRole("button", { name: "ایجاد کاربر" }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        "/auth/users",
        expect.objectContaining({
          method: "POST",
          body: expect.stringContaining("09129998877"),
        })
      );
    });
  });

  it("handles pending tab approve and reject via confirmation AlertDialog (FR-035)", async () => {
    mockApiFetch.mockImplementation((url: string, init?: any) => {
      if (url.includes("is_active=false")) {
        return Promise.resolve({
          items: [
            {
              id: "pending-1",
              phone: "09123334455",
              full_name: "متقاضی جدید",
              role: "sales_agent",
              is_active: false,
            },
          ],
          total: 1,
          page: 1,
          page_size: 20,
          total_pages: 1,
          counts: { active: 2, pending: 1 },
        });
      }
      if (url.startsWith("/auth/users?")) {
        return Promise.resolve({
          items: [],
          total: 0,
          page: 1,
          page_size: 20,
          total_pages: 1,
          counts: { active: 2, pending: 1 },
        });
      }
      return Promise.resolve({});
    });

    renderWithClient(<AdminUsersPage />);

    // Radix TabsTrigger switches on mouseDown/click
    const pendingTab = screen.getByRole("tab", { name: /در انتظار تایید/ });
    fireEvent.mouseDown(pendingTab);
    fireEvent.click(pendingTab);

    await waitFor(() => {
      expect(screen.getAllByText("متقاضی جدید").length).toBeGreaterThan(0);
    });

    // Click تایید
    const approveBtns = screen.getAllByRole("button", { name: "تایید" });
    fireEvent.click(approveBtns[0]);

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        "/auth/users/pending-1/approve",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ is_active: true, role: "sales_agent" }),
        })
      );
    });

    // Click رد -> opens confirmation AlertDialog -> calls DELETE /auth/users/pending-1
    const rejectBtns = screen.getAllByRole("button", { name: "رد" });
    fireEvent.click(rejectBtns[0]);

    expect(screen.getByText("رد درخواست ثبت‌نام کاربر")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "تایید رد و حذف" }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        "/auth/users/pending-1",
        expect.objectContaining({ method: "DELETE" })
      );
    });
  });

  it("EditUserQuotaDialog calls PUT /reporting/users/{id}/quota, invalidates queries, and shows inline error on failure (T006)", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    const onOpenChange = vi.fn();

    // First test failure keeps dialog open and shows inline error
    mockApiFetch.mockRejectedValueOnce({
      status: 422,
      detail: "سهمیه نامعتبر است",
    });

    renderWithClient(
      <EditUserQuotaDialog
        open={true}
        onOpenChange={onOpenChange}
        userId="u-10"
        userName="رضا حسینی"
        currentQuota={0}
      />,
      queryClient
    );

    fireEvent.click(screen.getByRole("button", { name: "ذخیره سهمیه" }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        "/reporting/users/u-10/quota",
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({ monthly_quota: 0 }),
        })
      );
      expect(screen.getByText("سهمیه نامعتبر است")).toBeTruthy();
    });
    expect(onOpenChange).not.toHaveBeenCalledWith(false);

    // Now test success invalidates ["reporting"] and ["admin-users"] and closes
    mockApiFetch.mockResolvedValueOnce({ user_id: "u-10", monthly_quota: 50000000 });
    const input = screen.getByPlaceholderText("مثال: ۵۰,۰۰۰,۰۰۰");
    fireEvent.change(input, { target: { value: "50000000" } });
    fireEvent.click(screen.getByRole("button", { name: "ذخیره سهمیه" }));

    await waitFor(() => {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["reporting"] });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["admin-users"] });
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });
});
