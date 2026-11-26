import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CustomersPage from "../page";
import { CustomerProfileSheet } from "@/components/customers/customer-profile-sheet";

const mockApiFetch = vi.fn();
const mockDownloadBlob = vi.fn();
vi.mock("@/lib/api", () => ({
  apiFetch: (...args: any[]) => mockApiFetch(...args),
  downloadBlob: (...args: any[]) => mockDownloadBlob(...args),
  getApiErrorMessage: vi.fn((err, fallback) => err?.detail || err?.message || fallback),
}));

let mockUser: any = { id: "admin-1", role: "admin", fullName: "مدیر ارشد" };
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({ user: mockUser }),
}));

vi.mock("@/lib/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
}

describe("CustomersPage & CustomerProfileSheet (FR-026, FR-027, FR-042, FR-043, FR-046)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser = { id: "admin-1", role: "admin", fullName: "مدیر ارشد" };
  });

  it("shows > 5000 CSV warning AlertDialog and keeps 409 error inline on company delete (FR-026, FR-027, FR-042)", async () => {
    mockApiFetch.mockImplementation((url: string, init?: any) => {
      if (url.startsWith("/customers/companies/all")) {
        return Promise.resolve({
          items: [
            {
              id: "comp-1",
              name: "شرکت فناوری پارس",
              industry: "نرم‌افزار",
            },
          ],
          total: 1,
          page: 1,
          page_size: 50,
          total_pages: 1,
        });
      }
      if (url.startsWith("/customers?")) {
        return Promise.resolve({
          items: [],
          total: 5500,
          page: 1,
          page_size: 50,
          total_pages: 110,
        });
      }
      if (url === "/customers/companies/comp-1" && init?.method === "DELETE") {
        return Promise.reject({
          status: 409,
          detail: "امکان حذف شرکت دارای مخاطب فعال وجود ندارد.",
        });
      }
      return Promise.resolve({});
    });

    renderWithClient(<CustomersPage />);

    await waitFor(() => {
      expect(screen.getByText("هیچ مشتری یا مخاطبی یافت نشد.")).toBeTruthy();
    });

    // FR-026 > 5000 CSV warning
    fireEvent.click(screen.getByRole("button", { name: /خروجی CSV/ }));
    expect(mockDownloadBlob).not.toHaveBeenCalled();
    expect(screen.getByText("هشدار حجم بالای خروجی CSV")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "ادامه و دانلود" }));
    await waitFor(() => {
      expect(mockDownloadBlob).toHaveBeenCalledWith(
        "/customers/export",
        "peyvand_customers.csv"
      );
    });

    // Switch to companies tab and test server search (FR-042)
    const companiesTab = screen.getByRole("tab", { name: /شرکت‌ها و سازمان‌ها/ });
    fireEvent.mouseDown(companiesTab);
    fireEvent.click(companiesTab);

    await waitFor(() => {
      expect(screen.getByText("شرکت فناوری پارس")).toBeTruthy();
    });

    const searchInput = screen.getByPlaceholderText(/جستجو در شرکت‌ها/);
    fireEvent.change(searchInput, { target: { value: "پارس" } });

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        "/customers/companies/all?search=%D9%BE%D8%A7%D8%B1%D8%B3"
      );
    });

    // FR-027: 409 on company delete persists inside AlertDialog
    await waitFor(() => {
      expect(screen.getByLabelText("حذف شرکت شرکت فناوری پارس")).toBeTruthy();
    });
    fireEvent.click(screen.getByLabelText("حذف شرکت شرکت فناوری پارس"));
    fireEvent.click(screen.getByRole("button", { name: "حذف شرکت" }));

    await waitFor(() => {
      expect(
        screen.getByText("امکان حذف شرکت دارای مخاطب فعال وجود ندارد.")
      ).toBeTruthy();
    });
  });

  it("CustomerProfileSheet enforces timeline delete RBAC and hides delete on system events (FR-043)", async () => {
    mockUser = { id: "agent-1", role: "sales_agent", fullName: "کارشناس" };
    mockApiFetch.mockResolvedValue({});

    const customer = {
      id: "cust-1",
      name: "حسین کریمی",
      phone: "09121112233",
      interactions: [
        {
          id: "ev-sys",
          type: "conversion",
          title: "تبدیل از سرنخ",
          detail: "تبدیل خودکار",
          author_id: "agent-1",
          created_at: "2026-11-20T10:00:00Z",
        },
        {
          id: "ev-other",
          type: "note",
          title: "یادداشت همکار",
          detail: "ثبت شده توسط همکار",
          author_id: "agent-2",
          created_at: "2026-11-21T10:00:00Z",
        },
        {
          id: "ev-own",
          type: "note",
          title: "یادداشت خودم",
          detail: "پیگیری تلفنی",
          author_id: "agent-1",
          created_at: "2026-11-22T10:00:00Z",
        },
      ],
    };

    renderWithClient(
      <CustomerProfileSheet
        customer={customer}
        onClose={vi.fn()}
        onUpdated={vi.fn()}
      />
    );

    // System event and other agent's note must NOT have delete buttons
    expect(screen.queryByLabelText("حذف رویداد تبدیل از سرنخ")).toBeNull();
    expect(screen.queryByLabelText("حذف رویداد یادداشت همکار")).toBeNull();

    // Own manual note HAS delete button
    const ownDeleteBtn = screen.getByLabelText("حذف رویداد یادداشت خودم");
    fireEvent.click(ownDeleteBtn);

    expect(screen.getByText("حذف رویداد تایم‌لاین")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "حذف رویداد" }));

    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        "/customers/cust-1/timeline/ev-own",
        expect.objectContaining({ method: "DELETE" })
      );
    });
  });
});
