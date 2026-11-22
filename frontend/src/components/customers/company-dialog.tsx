"use client";

import React, { useState, useEffect } from "react";
import { apiFetch, getApiErrorMessage } from "@/lib/api";
import { toPersianDigits, parsePersianDigits } from "@/lib/formatters";
import { validateIranianPhone } from "@/lib/validations";
import { useToast } from "@/lib/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface CompanyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  company?: any | null;
  onSuccess: () => void;
}

export function CompanyDialog({
  open,
  onOpenChange,
  company,
  onSuccess,
}: CompanyDialogProps) {
  const { toast } = useToast();
  const isEditing = Boolean(company?.id);

  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [address, setAddress] = useState("");

  const [nameError, setNameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Sync state on open/edit or reset on close
  useEffect(() => {
    if (open) {
      if (company) {
        setName(company.name || "");
        setIndustry(company.industry || "");
        setPhone(company.phone ? toPersianDigits(company.phone) : "");
        setWebsite(company.website || "");
        setAddress(company.address || "");
      } else {
        setName("");
        setIndustry("");
        setPhone("");
        setWebsite("");
        setAddress("");
      }
      setNameError(null);
      setPhoneError(null);
      setFormError(null);
    }
  }, [open, company]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setNameError(null);
    setPhoneError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameError("لطفاً نام شرکت یا سازمان را وارد نمایید.");
      return;
    }

    let normalizedPhone: string | null = null;
    if (phone.trim()) {
      const phoneRes = validateIranianPhone(phone);
      if (!phoneRes.isValid) {
        setPhoneError(phoneRes.error || "شماره تلفن معتبر نیست.");
        return;
      }
      normalizedPhone = phoneRes.normalized;
    }

    setSubmitting(true);
    try {
      if (isEditing && company?.id) {
        await apiFetch(`/customers/companies/${company.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: trimmedName,
            industry: industry.trim() || null,
            phone: normalizedPhone,
            website: website.trim() || null,
            address: address.trim() || null,
          }),
        });
        toast({
          title: "شرکت به‌روزرسانی شد",
          description: `اطلاعات «${trimmedName}» با موفقیت ذخیره گردید`,
          variant: "success",
        });
      } else {
        await apiFetch("/customers/companies", {
          method: "POST",
          body: JSON.stringify({
            name: trimmedName,
            industry: industry.trim() || null,
            phone: normalizedPhone,
            website: website.trim() || null,
            address: address.trim() || null,
          }),
        });
        toast({
          title: "شرکت جدید ثبت شد",
          description: `سازمان «${trimmedName}» با موفقیت افزوده گردید`,
          variant: "success",
        });
      }
      onSuccess();
      onOpenChange(false);
    } catch (err: any) {
      // Single channel 409/error display via dialog banner
      const msg = getApiErrorMessage(err, "خطایی در ثبت اطلاعات شرکت رخ داد.");
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "ویرایش اطلاعات شرکت" : "ثبت شرکت و سازمان جدید"}
          </DialogTitle>
        </DialogHeader>

        {formError && (
          <div
            role="alert"
            aria-live="polite"
            className="p-3 rounded-2xl bg-destructive/10 text-destructive text-xs font-bold"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">
              نام شرکت یا سازمان <span className="text-destructive">*</span>
            </label>
            <Input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError(null);
              }}
              placeholder="مثال: داده‌پردازان فناور"
              className={nameError ? "border-destructive focus-visible:ring-destructive" : ""}
            />
            {nameError && (
              <p className="text-[11px] font-bold text-destructive">{nameError}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">صنعت و حوزه فعالیت</label>
            <Input
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="مثال: فناوری اطلاعات، ساختمانی، دارویی"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">شماره تماس رسمی</label>
            <Input
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (phoneError) setPhoneError(null);
              }}
              placeholder="۰۲۱۸۸۹۹۰۰۱۱"
              dir="ltr"
              className={`text-start ${phoneError ? "border-destructive focus-visible:ring-destructive" : ""}`}
            />
            {phoneError && (
              <p className="text-[11px] font-bold text-destructive">{phoneError}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">وب‌سایت</label>
            <Input
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://example.com"
              dir="ltr"
              className="text-start"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">آدرس دفتر مرکزی</label>
            <Textarea
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="تهران، خیابان ولیعصر..."
              rows={2}
            />
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-border/50">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              انصراف
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "در حال ذخیره..." : isEditing ? "ذخیره تغییرات" : "ثبت شرکت"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
