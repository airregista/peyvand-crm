import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import LeadsPage from "../page";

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

const mockReplace = vi.fn();
let mockSearchParams = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace }),
  useSearchParams: () => mockSearchParams,
}));

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
  );
}

describe("LeadsPage (FR-025, FR-026, FR-039, FR-044, FR-046)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser = { id: "admin-1", role: "admin", fullName: "مدیر ارشد" };
    mockSearchParams = new URLSearchParams();
    window.sessionStorage.clear();
  });

  it("requires confirmation dialog before PATCH on تماس & تایید (FR-025) and shows assigned_to_name", async () => {
    mockApiFetch.mockImplementation((url: string, init?: any) => {
      if (url.startsWith("/leads?") && !init) {
        return Promise.resolve({
          items: [
            {
              id: "lead-1",
              full_name: "مریم احمدی",
              phone: "09121112233",
              source: "وب‌سایت",
              status: "new",
              priority: "high",
              assigned_to_id: "agent-1",
              assigned_to_name: "کیانوش رضایی",
            },
          ],
          total: 1,
          page: 1,
          page_size: 20,
          total_pages: 1,
        });
      }
      return Promise.resolve({});
    });

    renderWithClient(<LeadsPage />);

    await waitFor(() => {
      expect(screen.getByText("مریم احمدی")).toBeTruthy();
      expect(screen.getByText("مسئول: کیانوش رضایی")).toBeTruthy();
    });

    // Click تماس -> must NOT call PATCH immediately; opens confirmation AlertDialog
    fireEvent.click(screen.getByRole("button", { name: "تماس" }));
    expect(mockApiFetch).not.toHaveBeenCalledWith(
      "/leads/lead-1",
      expect.objectContaining({ method: "PATCH" })
    );
    expect(screen.getByText("تایید ثبت تماس اولیه")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "تایید و ثبت" }));
    await waitFor(() => {
      expect(mockApiFetch).toHaveBeenCalledWith(
        "/leads/lead-1",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ status: "contacted" }),
        })
      );
    });
  });

  it("shows > 5000 CSV warning AlertDialog before download (FR-026)", async () => {
    mockApiFetch.mockResolvedValue({
      items: [],
      total: 5200,
      page: 1,
      page_size: 20,
      total_pages: 260,
    });

    renderWithClient(<LeadsPage />);

    await waitFor(() => {
      expect(screen.getByText("هیچ سرنخی با این شرایط یافت نشد.")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /خروجی CSV/ }));
    expect(mockDownloadBlob).not.toHaveBeenCalled();
    expect(screen.getByText("هشدار حجم بالای خروجی CSV")).toBeTruthy();
    expect(screen.getByText(/۵[,٬]۲۰۰/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "ادامه و دانلود" }));
    await waitFor(() => {
      expect(mockDownloadBlob).toHaveBeenCalledWith("/leads/export", "peyvand_leads.csv");
    });
  });

  it("hides import/export buttons for sales_agent (FR-046) and blocks converted lead delete (FR-039)", async () => {
    mockUser = { id: "agent-1", role: "sales_agent", fullName: "کارشناس" };
    mockApiFetch.mockResolvedValue({
      items: [
        {
          id: "lead-own",
          full_name: "سرنخ خودم",
          phone: "09121112233",
          source: "اینستاگرام",
          status: "new",
          priority: "medium",
          assigned_to_id: "agent-1",
        },
        {
          id: "lead-conv",
          full_name: "سرنخ تبدیل‌شده",
          phone: "09124445566",
          source: "وب‌سایت",
          status: "converted",
          priority: "low",
          assigned_to_id: "agent-1",
        },
        {
          id: "lead-other",
          full_name: "سرنخ همکار",
          phone: "09127778899",
          source: "معرفی",
          status: "new",
          priority: "low",
          assigned_to_id: "agent-2",
        },
      ],
      total: 3,
      page: 1,
      page_size: 20,
      total_pages: 1,
    });

    renderWithClient(<LeadsPage />);

    await waitFor(() => {
      expect(screen.getByText("سرنخ خودم")).toBeTruthy();
    });

    expect(screen.queryByRole("button", { name: /خروجی CSV/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /ورود گروهی/ })).toBeNull();

    // Own new lead has enabled delete button
    const ownDeleteBtn = screen.getByLabelText("حذف سرنخ سرنخ خودم");
    expect((ownDeleteBtn as HTMLButtonElement).disabled).toBe(false);

    // Converted lead delete button is disabled
    const convDeleteBtn = screen.getByLabelText(
      "حذف سرنخ سرنخ تبدیل‌شده (غیرفعال برای سرنخ تبدیل‌شده)"
    );
    expect((convDeleteBtn as HTMLButtonElement).disabled).toBe(true);

    // Other agent's lead has no delete button
    expect(screen.queryByLabelText("حذف سرنخ سرنخ همکار")).toBeNull();
  });

  it("displays removable source badge synced with ?source=... deep-link (FR-044)", async () => {
    mockSearchParams = new URLSearchParams("source=اینستاگرام");
    mockApiFetch.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      page_size: 20,
      total_pages: 1,
    });

    renderWithClient(<LeadsPage />);

    await waitFor(() => {
      expect(screen.getByText("منبع: اینستاگرام")).toBeTruthy();
    });

    fireEvent.click(screen.getByLabelText("حذف فیلتر منبع اینستاگرام"));
    expect(mockReplace).toHaveBeenCalledWith("/leads");
  });
});
