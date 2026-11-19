/** Token-refresh interceptor (audit TEST-11): the riskiest untested frontend logic. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// api.ts reads localStorage — jsdom provides it.
// Backend /auth/refresh returns { access_token, token_type } (no refresh_token rotation).

describe("apiFetch 401 → refresh → retry", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("retries once after a successful refresh", async () => {
    localStorage.setItem("peyvand_access_token", "expired");
    localStorage.setItem("peyvand_refresh_token", "valid-refresh");

    let calls = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      calls++;
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      if (url.includes("/auth/refresh")) {
        return new Response(JSON.stringify({ access_token: "new-access", token_type: "bearer" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (auth === "Bearer expired") {
        return new Response(JSON.stringify({ detail: "unauthorized" }), {
          status: 401,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }));

    const { apiFetch } = await import("../api");
    const res = await apiFetch("/customers");
    expect(calls).toBe(3); // 401 → refresh → retry
    expect(res).toEqual({ ok: true });
  });

  it("single-flight: two concurrent 401s trigger one refresh", async () => {
    localStorage.setItem("peyvand_access_token", "expired");
    localStorage.setItem("peyvand_refresh_token", "valid-refresh");
    let refreshCalls = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("/auth/refresh")) {
        refreshCalls++;
        return new Response(JSON.stringify({ access_token: "na", token_type: "bearer" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response("{}", {
        status: 401,
        headers: { "content-type": "application/json" },
      });
    }));
    const { apiFetch } = await import("../api");
    await Promise.allSettled([apiFetch("/a"), apiFetch("/b")]);
    expect(refreshCalls).toBe(1);
  });

  it("failed refresh clears tokens and redirects to /login", async () => {
    localStorage.setItem("peyvand_access_token", "expired");
    localStorage.setItem("peyvand_refresh_token", "dead-refresh");
    window.history.replaceState(null, "", "/dashboard");
    // jsdom پردازش ناوبری real را انجام نمی‌دهد — assignment را جاسوسی می‌کنیم
    const hrefSetter = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, get pathname() { return "/dashboard"; }, set href(v: string) { hrefSetter(v); } },
    });

    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("/auth/refresh")) {
        return new Response(JSON.stringify({ detail: "invalid" }), {
          status: 401,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response("{}", {
        status: 401,
        headers: { "content-type": "application/json" },
      });
    }));

    const { apiFetch } = await import("../api");
    await expect(apiFetch("/customers")).rejects.toBeTruthy();
    expect(localStorage.getItem("peyvand_access_token")).toBeNull();
    expect(localStorage.getItem("peyvand_refresh_token")).toBeNull();
    expect(hrefSetter).toHaveBeenCalledWith("/login");
  });

  it("downloadBlob falls back to clearTokens + /login when refresh dies", async () => {
    localStorage.setItem("peyvand_access_token", "expired");
    localStorage.setItem("peyvand_refresh_token", "dead-refresh");
    window.history.replaceState(null, "", "/dashboard");
    const hrefSetter = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, get pathname() { return "/dashboard"; }, set href(v: string) { hrefSetter(v); } },
    });

    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("/auth/refresh")) {
        return new Response(JSON.stringify({ detail: "invalid" }), {
          status: 401,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response("{}", {
        status: 401,
        headers: { "content-type": "application/json" },
      });
    }));

    const { downloadBlob } = await import("../api");
    await expect(downloadBlob("/customers/export", "f.csv")).rejects.toBeTruthy();
    expect(localStorage.getItem("peyvand_access_token")).toBeNull();
    expect(hrefSetter).toHaveBeenCalledWith("/login");
  });

  it("formatMoney: NaN coalesces to 0 and formats toman", async () => {
    const { formatMoney } = await import("../formatters");
    expect(formatMoney(NaN)).toBe(formatMoney(0));
  });
});
