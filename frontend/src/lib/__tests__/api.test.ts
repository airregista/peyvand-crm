/** Token-refresh interceptor (audit TEST-11): the riskiest untested frontend logic.
 *  plan 024: cookie contract — tokens live in HttpOnly cookies; refresh is a
 *  bodyless POST that re-issues cookies via Set-Cookie. Same semantics pinned:
 *  single-flight, retry-after-refresh, dead-refresh → /login. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Backend /auth/refresh returns { ok: true } — the new access cookie rides Set-Cookie.

describe("apiFetch 401 → refresh → retry", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("retries once after a successful refresh", async () => {
    let calls = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      calls++;
      if (url.includes("/auth/refresh")) {
        // cookie contract: bodyless POST, minimal ack body (cookie rides Set-Cookie)
        expect(init?.body).toBeUndefined();
        expect(init?.credentials).toBe("include");
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (calls === 1) {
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
    let refreshCalls = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("/auth/refresh")) {
        refreshCalls++;
        return new Response(JSON.stringify({ ok: true }), {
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

  it("failed refresh redirects to /login without a retry loop", async () => {
    window.history.replaceState(null, "", "/dashboard");
    // jsdom پردازش ناوبری real را انجام نمی‌دهد — assignment را جاسوسی می‌کنیم
    const hrefSetter = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, get pathname() { return "/dashboard"; }, set href(v: string) { hrefSetter(v); } },
    });

    let refreshCalls = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("/auth/refresh")) {
        refreshCalls++;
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
    // one refresh attempt only, then redirect — no retry loop, no token cleanup (none exists)
    expect(refreshCalls).toBe(1);
    expect(hrefSetter).toHaveBeenCalledWith("/login");
  });

  it("downloadBlob falls back to /login redirect when refresh dies", async () => {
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
    expect(hrefSetter).toHaveBeenCalledWith("/login");
  });

  it("formatMoney: NaN coalesces to 0 and formats toman", async () => {
    const { formatMoney } = await import("../formatters");
    expect(formatMoney(NaN)).toBe(formatMoney(0));
  });
});
