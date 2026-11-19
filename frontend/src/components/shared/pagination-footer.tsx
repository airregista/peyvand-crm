"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { toPersianDigits } from "@/lib/formatters";
import { Button } from "@/components/ui/button";

interface PaginationFooterProps {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (p: number) => void;
  /** اسم آیتم برای جمله‌ی «مجموع N ...» (مثلاً سرنخ / مخاطب) */
  itemLabel: string;
}

export function PaginationFooter({ page, totalPages, total, onPageChange, itemLabel }: PaginationFooterProps) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between pt-4 text-xs text-muted-foreground">
      <span>
        نمایش صفحه {toPersianDigits(page)} از {toPersianDigits(totalPages)} (مجموع{" "}
        {toPersianDigits(total)} {itemLabel})
      </span>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronRight className="h-4 w-4 ms-1" />
          قبلی
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          بعدی
          <ChevronLeft className="h-4 w-4 me-1" />
        </Button>
      </div>
    </div>
  );
}
