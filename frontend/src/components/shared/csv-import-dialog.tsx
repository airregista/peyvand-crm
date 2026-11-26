"use client";

import React, { useState } from "react";
import { Upload, FileSpreadsheet, CheckCircle2, AlertCircle, FileDown } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toPersianDigits } from "@/lib/formatters";
import { apiFetch, downloadBlob } from "@/lib/api";
import { useToast } from "@/lib/use-toast";

interface CsvImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  importEndpoint: string;
  templateEndpoint: string;
  templateFilename: string;
  onSuccess: () => void;
}

export function CsvImportDialog({
  open,
  onOpenChange,
  title,
  importEndpoint,
  templateEndpoint,
  templateFilename,
  onSuccess,
}: CsvImportDialogProps) {
  const { toast } = useToast();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleDownloadTemplate = async () => {
    try {
      await downloadBlob(templateEndpoint, templateFilename);
      toast({
        title: "فایل الگو با موفقیت دانلود شد",
        variant: "success",
      });
    } catch (err: any) {
      toast({
        title: "خطا در دانلود الگو",
        description: err.message || "امکان دریافت فایل الگو وجود ندارد",
        variant: "destructive",
      });
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const data = await apiFetch<any>(importEndpoint, {
        method: "POST",
        body: formData,
      });

      setResult(data);
      onSuccess();
    } catch (err: any) {
      setError(err.detail || err.message || "خطا در بارگذاری و پردازش فایل.");
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setFile(null);
    setResult(null);
    setError(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md font-vazirmatn text-start" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-black text-foreground">
            <FileSpreadsheet className="h-5 w-5 text-accent-foreground" />
            <span>{title}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            بارگذاری گروهی اطلاعات با استفاده از فایل اکسل یا CSV استاندارد
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* Step 1: Download Template */}
          <div className="p-3.5 rounded-2xl bg-muted/30 border border-border space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground">
                ۱. دریافت فایل الگوی استاندارد:
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadTemplate}
                className="h-8 gap-1.5 text-xs rounded-xl"
              >
                <FileDown className="h-4 w-4" />
                <span>دانلود نمونه CSV</span>
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              اطلاعات را مطابق با ستون‌های این الگو ذخیره نموده و با فرمت CSV ذخیره نمایید.
            </p>
          </div>

          {/* Step 2: Upload File (T083) */}
          <div className="space-y-2">
            <Label className="text-xs font-bold text-foreground block">
              ۲. انتخاب فایل CSV برای بارگذاری:
            </Label>
            <div className="flex items-center gap-3 p-3 rounded-2xl border border-dashed border-border bg-muted/20 hover:border-primary/50 transition-colors">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="gap-2 text-xs font-bold shrink-0"
              >
                <Upload className="h-4 w-4 text-primary" />
                <span>انتخاب فایل</span>
              </Button>
              <span className="text-xs text-muted-foreground truncate flex-1">
                {file ? file.name : "هیچ فایلی انتخاب نشده است (.csv)"}
              </span>
              {file && (
                <Badge variant="accent" className="text-[10px] shrink-0 font-bold">
                  آماده بارگذاری
                </Badge>
              )}
            </div>
            <Input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="hidden"
              aria-label="انتخاب فایل CSV"
            />
          </div>

          {error && (
            <div
              role="alert"
              aria-live="assertive"
              className="p-3 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center gap-2 text-xs font-bold text-destructive"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="p-3.5 rounded-2xl bg-success/10 border border-success/20 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-success">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>ورود اطلاعات انجام شد</span>
                </div>
                <Badge variant="success" className="text-[10px]">
                  موفق
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-foreground pt-1">
                <div className="p-2.5 rounded-xl bg-card border border-border">
                  <span className="text-[10px] text-muted-foreground block">تعداد رکوردهای ثبت شده</span>
                  <span className="font-extrabold text-sm text-success">
                    {toPersianDigits(result.imported_count)}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-card border border-border">
                  <span className="text-[10px] text-muted-foreground block">رد شده یا تکراری</span>
                  <span className="font-extrabold text-sm text-warning">
                    {toPersianDigits(result.skipped_count)}
                  </span>
                </div>
              </div>

              {result.errors && result.errors.length > 0 && (
                <div className="mt-2 text-[11px] text-muted-foreground max-h-24 overflow-y-auto space-y-1 pe-1">
                  {result.errors.map((e: any, idx: number) => (
                    <div key={idx} className="text-warning">
                      ردیف {toPersianDigits(e.row)} ({toPersianDigits(e.phone)}): {e.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="outline" onClick={handleClose} className="rounded-xl text-xs">
              {result ? "بستن" : "انصراف"}
            </Button>
            {!result && (
              <Button
                type="button"
                onClick={handleUpload}
                disabled={!file || loading}
                className="gap-2 rounded-xl text-xs"
              >
                <Upload className="h-4 w-4" />
                <span>{loading ? "در حال پردازش..." : "ورود اطلاعات"}</span>
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
