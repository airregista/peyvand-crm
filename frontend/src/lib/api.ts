"use client";

import { API_BASE_URL } from "@/lib/constants";

function extractDetailText(detail: unknown): string | null {
  if (typeof detail === "string") {
    return detail.trim() ? detail : null;
  }
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (typeof item === "object" && item !== null) {
          const obj = item as { msg?: unknown; message?: unknown };
          if (typeof obj.msg === "string" && obj.msg.trim()) return obj.msg;
          if (typeof obj.message === "string" && obj.message.trim()) return obj.message;
        }
        return String(item);
      })
      .filter(Boolean);
    return messages.length > 0 ? messages.join("، ") : null;
  }
  if (detail && typeof detail === "object") {
    const obj = detail as { msg?: unknown; message?: unknown; detail?: unknown };
    if (typeof obj.msg === "string" && obj.msg.trim()) return obj.msg;
    if (typeof obj.message === "string" && obj.message.trim()) return obj.message;
    if (obj.detail !== undefined) return extractDetailText(obj.detail);
  }
  return null;
}

export class ApiError<T = any> extends Error {
  detail: string | T;
  status: number;
  isConflict: boolean;

  constructor(status: number, detail: string | T) {
    const msg = extractDetailText(detail) ?? `خطای سرور (${status})`;
    super(msg);
    this.name = status === 409 ? "ConflictError" : "ApiError";
    this.status = status;
    this.detail = detail;
    this.isConflict = status === 409;
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

/**
 * Type guard for ApiError with status 409 Conflict.
 */
export function isConflictError(err: unknown): err is ApiError {
  return (
    (err instanceof ApiError && err.isConflict) ||
    (typeof err === "object" &&
      err !== null &&
      "status" in err &&
      (err as { status: number }).status === 409)
  );
}

export interface ConflictDetails {
  message: string;
  code?: string;
  raw?: any;
}

/**
 * Shared error handler for HTTP 409 Conflict.
 * Extracts user-facing Persian conflict message and optional error code.
 * Invokes optional callback and returns true if error was a 409 Conflict.
 */
export function handle409Conflict(
  err: unknown,
  onConflict?: (details: ConflictDetails) => void
): boolean {
  if (!isConflictError(err)) return false;

  let message = "این مورد به دلیل تداخل با رکوردهای موجود قابل انجام نیست.";
  let code: string | undefined = undefined;

  const detail = (err as any).detail;
  if (typeof detail === "string" && detail.trim()) {
    message = detail;
  } else if (typeof detail === "object" && detail !== null) {
    if (typeof detail.message === "string" && detail.message.trim()) {
      message = detail.message;
    }
    if (typeof detail.code === "string") {
      code = detail.code;
    }
  } else if ((err as any).message && typeof (err as any).message === "string") {
    message = (err as any).message;
  }

  if (onConflict) {
    onConflict({ message, code, raw: detail });
  }
  return true;
}

/**
 * Extracts a human-readable Persian error message from any API error or exception.
 */
export function getApiErrorMessage(
  err: unknown,
  fallback = "خطایی در برقراری ارتباط با سرور رخ داده است."
): string {
  if (typeof err === "string" && err.trim()) {
    return err;
  }
  if (typeof err === "object" && err !== null) {
    if ("detail" in err) {
      const extracted = extractDetailText((err as { detail: unknown }).detail);
      if (extracted) return extracted;
    }
    if ("message" in err && typeof (err as { message: unknown }).message === "string") {
      const msg = (err as { message: string }).message;
      if (msg.trim()) return msg;
    }
  }
  if (err instanceof Error && err.message.trim()) return err.message;
  return fallback;
}

// plan 024: tokens live in HttpOnly cookies now — nothing token-related is
// readable/writable from JS. Refresh rides the peyvand_refresh cookie (no body);
// the access cookie is re-issued by the backend on login/refresh.
let refreshPromise: Promise<boolean> | null = null;

async function doRefreshToken(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function tryRefreshSession(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = doRefreshToken().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

/**
 * Validates that a post-login redirect target is a relative same-origin path.
 */
export function sanitizeNextPath(next: string | null | undefined): string | null {
  if (!next || typeof next !== "string") return null;
  const trimmed = next.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return null;
  }
  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost" || parsed.pathname === "/login") {
      return null;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

function redirectToLogin(): void {
  if (typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
    const current = `${window.location.pathname}${window.location.search || ""}`;
    const safeNext = sanitizeNextPath(current);
    window.location.href = safeNext
      ? `/login?next=${encodeURIComponent(safeNext)}`
      : "/login";
  }
}

export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});

  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  // CSRF carve-out for FormData uploads: the backend CSRF guard 403s cookie
  // requests with browser-forgable simple content types unless a custom header
  // is present (cross-origin forms can't set one without preflight).
  if (options.body instanceof FormData && !headers.has("X-Requested-With")) {
    headers.set("X-Requested-With", "XMLHttpRequest");
  }

  const url = endpoint.startsWith("http")
    ? endpoint
    : `${API_BASE_URL}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

  let response = await fetch(url, {
    ...options,
    headers,
    credentials: "include",
  });

  // Handle 401 with automatic cookie refresh
  if (
    response.status === 401 &&
    !endpoint.includes("/auth/refresh") &&
    !endpoint.includes("/auth/otp/")
  ) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      response = await fetch(url, {
        ...options,
        headers,
        credentials: "include",
      });
    } else {
      redirectToLogin();
    }
  }

  if (!response.ok) {
    let errorDetail: any = `خطای سرور (${response.status})`;
    try {
      const errJson = await response.json();
      errorDetail = errJson.detail ?? errJson.message ?? errorDetail;
    } catch {
      // not JSON
    }
    const error = new ApiError(response.status, errorDetail);
    throw error;
  }

  if (response.status === 204) {
    return null as T;
  }

  const contentType = response.headers.get("content-type");
  if (contentType && contentType.includes("application/json")) {
    return (await response.json()) as T;
  }

  return (await response.text()) as unknown as T;
}

export async function downloadBlob(endpoint: string, filename: string): Promise<void> {
  const url = endpoint.startsWith("http")
    ? endpoint
    : `${API_BASE_URL}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

  let response = await fetch(url, {
    credentials: "include",
  });

  if (response.status === 401) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      response = await fetch(url, {
        credentials: "include",
      });
    } else {
      // هم‌سطح با apiFetch: رفرش ناموفق یعنی نشست مرده — هدایت به ورود
      redirectToLogin();
    }
  }

  if (!response.ok) {
    let errorDetail: unknown = "خطا در دریافت خروجی اکسل.";
    try {
      const errJson = await response.json();
      errorDetail = errJson.detail ?? errJson.message ?? errorDetail;
    } catch {
      // not JSON
    }
    throw new ApiError(response.status, errorDetail);
  }
  const blob = await response.blob();
  const objectUrl = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(objectUrl);
}

export async function logout(): Promise<void> {
  try {
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: "POST",
      credentials: "include",
    });
  } catch {
    // backend unreachable — clear client state regardless
  }
}
