"use client";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export interface ApiError {
  detail: string;
  status: number;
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

function redirectToLogin(): void {
  if (typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
    window.location.href = "/login";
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
  if (response.status === 401 && !endpoint.includes("/auth/refresh")) {
    if (!refreshPromise) {
      refreshPromise = doRefreshToken().finally(() => {
        refreshPromise = null;
      });
    }

    const refreshed = await refreshPromise;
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
    let errorDetail = `خطای سرور (${response.status})`;
    try {
      const errJson = await response.json();
      errorDetail = errJson.detail || errJson.message || errorDetail;
    } catch {
      // not JSON
    }
    const error: ApiError = {
      detail: errorDetail,
      status: response.status,
    };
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
  let response = await fetch(`${API_BASE_URL}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`, {
    credentials: "include",
  });

  if (response.status === 401) {
    if (!refreshPromise) {
      refreshPromise = doRefreshToken().finally(() => {
        refreshPromise = null;
      });
    }
    const refreshed = await refreshPromise;
    if (refreshed) {
      response = await fetch(`${API_BASE_URL}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`, {
        credentials: "include",
      });
    } else {
      // هم‌سطح با apiFetch: رفرش ناموفق یعنی نشست مرده — هدایت به ورود
      redirectToLogin();
    }
  }

  if (!response.ok) throw new Error("خطا در دریافت خروجی اکسل.");
  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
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
