"use client";

import React, { useState, useEffect } from "react";
import { Phone, ArrowRight, ShieldCheck, RefreshCw, AlertTriangle, CheckCircle2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { toPersianDigits } from "@/lib/formatters";
import { normalizePhone } from "@/lib/validations";

export default function LoginPage() {
  const { login } = useAuth();
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [code, setCode] = useState("");
  const [timer, setTimer] = useState(120);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingApproval, setPendingApproval] = useState(false);

  useEffect(() => {
    let interval: any = null;
    if (step === "otp" && timer > 0) {
      interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [step, timer]);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanPhone = phone.trim().replace(/\s+/g, "");
    if (!cleanPhone.startsWith("09") || cleanPhone.length !== 11) {
      setError("شماره همراه باید ۱۱ رقم بوده و با ۰۹ شروع شود (مثال: ۰۹۱۲۳۴۵۶۷۸۹)");
      return;
    }

    setLoading(true);
    try {
      await apiFetch("/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ phone: cleanPhone }),
      });
      setStep("otp");
      setTimer(120);
      setCode("");
    } catch (err: any) {
      setError(err.detail || "خطا در برقراری ارتباط با سرور. لطفاً مجدداً تلاش کنید.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (code.length !== 5) {
      setError("لطفاً کد تایید ۵ رقمی را کامل وارد فرمایید.");
      return;
    }

    setLoading(true);
    try {
      const res: any = await apiFetch("/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({
          phone: phone.trim(),
          code: code.trim(),
          full_name: fullName.trim() || undefined,
        }),
      });

      // Tokens ride HttpOnly cookies set by the backend — nothing stored client-side
      login(res.user);
    } catch (err: any) {
      if (err.status === 403) {
        setPendingApproval(true);
      } else {
        setError(err.detail || "کد وارد شده نادرست یا منقضی شده است.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (timer > 0) return;
    setError(null);
    setLoading(true);
    try {
      await apiFetch("/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ phone: phone.trim() }),
      });
      setTimer(120);
      setCode("");
    } catch (err: any) {
      setError(err.detail || "خطا در ارسال مجدد کد پیامکی.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-background text-foreground font-vazirmatn flex items-center justify-center p-4 relative overflow-hidden select-none">
      {/* Background Decor */}
      <div
        className="absolute inset-0 opacity-40 pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(hsl(var(--border)) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-border bg-card shadow-xl overflow-hidden">
        {/* Header */}
        <div className="p-6 sm:p-8 text-center space-y-3 border-b border-border/60">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-black text-2xl shadow-sm">
            پ
          </div>
          <div>
            <h1 className="text-xl font-black text-foreground tracking-tight">
              سامانه ارتباط با مشتریان پیوند
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              ورود امن به محیط کاری با رمز یکبار مصرف (OTP)
            </p>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 sm:p-8 space-y-6">
          {error && (
            <div className="p-3.5 rounded-2xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {pendingApproval ? (
            <div className="text-center space-y-4 py-4">
              <div className="mx-auto h-12 w-12 rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-foreground">
                  درخواست ثبت نام ثبت شد
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  حساب کاربری شما ایجاد گردید و به محض تایید توسط مدیر سیستم،
                  فعال و قابل استفاده خواهد بود.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPendingApproval(false);
                  setStep("phone");
                }}
                className="w-full min-h-[44px] rounded-full bg-primary text-primary-foreground text-xs font-bold hover:opacity-95"
              >
                بازگشت به صفحه ورود
              </button>
            </div>
          ) : step === "phone" ? (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div className="space-y-1.5 text-right">
                <label className="text-xs font-bold text-foreground">
                  شماره تلفن همراه
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(normalizePhone(e.target.value))}
                    onPaste={(e) => {
                      e.preventDefault();
                      const text = e.clipboardData.getData("text");
                      setPhone(normalizePhone(text));
                    }}
                    placeholder="09121234567"
                    maxLength={11}
                    className="h-12 w-full rounded-2xl border border-input bg-muted/40 ps-10 pe-4 text-center text-base font-bold tracking-wider text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    required
                    autoFocus
                  />
                  <Phone className="absolute start-3 top-3.5 h-5 w-5 text-muted-foreground" />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  کد ورود ۵ رقمی به این شماره پیامک خواهد شد.
                </p>
              </div>

              <div className="space-y-1.5 text-right">
                <label className="text-xs font-bold text-foreground">
                  نام و نام خانوادگی (اختیاری برای اولین ورود)
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: علی احمدی"
                  className="h-12 w-full rounded-2xl border border-input bg-muted/40 px-4 text-sm font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] rounded-full bg-primary text-primary-foreground font-bold text-sm hover:opacity-95 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm"
              >
                {loading ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <span>دریافت کد تایید یکبار مصرف</span>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  ارسال شده به:{" "}
                  <strong className="text-foreground">{toPersianDigits(phone)}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setStep("phone")}
                  className="inline-flex items-center gap-1 text-primary hover:underline font-bold"
                >
                  <span>ویرایش شماره</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>

              <div className="space-y-2 text-center">
                <label className="text-xs font-bold text-foreground block">
                  کد ۵ رقمی تایید را وارد کنید
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="12345"
                  maxLength={5}
                  className="h-14 w-full rounded-2xl border border-input bg-muted/50 text-center text-2xl font-black tracking-widest text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  required
                  autoFocus
                />
              </div>

              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>زمان اعتبار کد:</span>
                {timer > 0 ? (
                  <span className="font-bold text-foreground">
                    {toPersianDigits(Math.floor(timer / 60))}:
                    {toPersianDigits(String(timer % 60).padStart(2, "0"))}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={loading}
                    className="text-primary font-bold hover:underline inline-flex items-center gap-1"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>ارسال مجدد پیامک</span>
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={loading || code.length !== 5}
                className="w-full min-h-[48px] rounded-full bg-primary text-primary-foreground font-bold text-sm hover:opacity-95 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm"
              >
                {loading ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <span>تایید و ورود به سامانه</span>
                )}
              </button>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 sm:px-8 py-4 bg-muted/30 border-t border-border/60 flex items-center justify-between text-[11px] text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-accent-foreground" />
            <span>رمزنگاری امن داده‌ها (HS256)</span>
          </div>
          <span>نسخه ۲.۰ «پیوند»</span>
        </div>
      </div>
    </div>
  );
}
