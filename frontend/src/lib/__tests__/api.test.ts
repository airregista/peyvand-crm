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
    expect(hrefSetter).toHaveBeenCalledWith("/login?next=%2Fdashboard");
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
    expect(hrefSetter).toHaveBeenCalledWith("/login?next=%2Fdashboard");
  });

  it("sanitizeNextPath only accepts safe same-origin relative paths (FR-004)", async () => {
    const { sanitizeNextPath } = await import("../api");
    expect(sanitizeNextPath("/leads?source=instagram")).toBe("/leads?source=instagram");
    expect(sanitizeNextPath("//evil.example/phish")).toBeNull();
    expect(sanitizeNextPath("https://evil.example")).toBeNull();
    expect(sanitizeNextPath("/login")).toBeNull();
    expect(sanitizeNextPath("")).toBeNull();
  });

  it("formatMoney: NaN coalesces to 0 and formats toman", async () => {
    const { formatMoney } = await import("../formatters");
    expect(formatMoney(NaN)).toBe(formatMoney(0));
  });

  it("handles HTTP 409 Conflict properly with ApiError and handle409Conflict helper", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            detail: {
              code: "PHONE_EXISTS_AS_CUSTOMER",
              message: "مشتری با این شماره تلفن از قبل در سیستم موجود است.",
            },
          }),
          {
            status: 409,
            headers: { "content-type": "application/json" },
          }
        );
      })
    );

    const { apiFetch, isConflictError, handle409Conflict, getApiErrorMessage } =
      await import("../api");

    let caughtError: any = null;
    try {
      await apiFetch("/customers");
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeTruthy();
    expect(caughtError.status).toBe(409);
    expect(caughtError.isConflict).toBe(true);
    expect(isConflictError(caughtError)).toBe(true);

    const conflictDetails: any[] = [];
    const handled = handle409Conflict(caughtError, (details) => {
      conflictDetails.push(details);
    });

    expect(handled).toBe(true);
    expect(conflictDetails.length).toBe(1);
    expect(conflictDetails[0].code).toBe("PHONE_EXISTS_AS_CUSTOMER");
    expect(conflictDetails[0].message).toBe("مشتری با این شماره تلفن از قبل در سیستم موجود است.");
    expect(getApiErrorMessage(caughtError)).toBe("مشتری با این شماره تلفن از قبل در سیستم موجود است.");
  });

  it("formatters: formatThousands and formatCurrency handle Persian formatting correctly", async () => {
    const { formatThousands, formatNumber, formatCurrency, formatMoney, formatJalaliDate } =
      await import("../formatters");

    expect(formatThousands(1500000)).toBe("۱,۵۰۰,۰۰۰");
    expect(formatNumber("2500000")).toBe("۲,۵۰۰,۰۰۰");
    expect(formatThousands(0)).toBe("۰");
    expect(formatThousands("")).toBe("");
    expect(formatThousands(null)).toBe("");

    expect(formatCurrency(1000000, "TOMAN")).toBe("۱,۰۰۰,۰۰۰ تومان");
    expect(formatCurrency(1000000, "IRT")).toBe("۱,۰۰۰,۰۰۰ تومان");
    expect(formatMoney(1000000)).toBe("۱,۰۰۰,۰۰۰ تومان");
    // T022: Foreign currencies formatted nominally without division by exchange rate
    expect(formatCurrency(1000, "USD")).toBe("۱,۰۰۰ دلار");
    expect(formatCurrency(2500, "EUR")).toBe("۲,۵۰۰ یورو");
    expect(formatCurrency(600000, "USD")).toContain("دلار");
    expect(formatCurrency(650000, "EUR")).toContain("یورو");

    const jalali = formatJalaliDate(new Date(2026, 2, 21)); // 2026-03-21 -> 1405/01/01
    expect(jalali).toBeTruthy();
  });

  it("getApiErrorMessage parses array validation errors cleanly (T019)", async () => {
    const { getApiErrorMessage, ApiError } = await import("../api");

    // FastAPI 422 array of validation errors
    const arrayError = new ApiError(422, [
      { loc: ["body", "phone"], msg: "شماره معتبر نیست" },
      { loc: ["body", "title"], msg: "عنوان الزامی است" },
    ]);

    const msg = getApiErrorMessage(arrayError);
    expect(msg).toBe("شماره معتبر نیست، عنوان الزامی است");

    // String array
    const stringArrayError = { detail: ["خطای اول", "خطای دوم"] };
    expect(getApiErrorMessage(stringArrayError)).toBe("خطای اول، خطای دوم");

    // Single object with msg
    const objMsgError = { detail: { msg: "پیام خطای تستی" } };
    expect(getApiErrorMessage(objMsgError)).toBe("پیام خطای تستی");
  });
});
