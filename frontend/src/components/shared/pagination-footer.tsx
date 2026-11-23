"use client";

import { toPersianDigits } from "@/lib/formatters";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationPrevious,
  PaginationNext,
} from "@/components/ui/pagination";

export interface PaginationFooterProps {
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
    <div className="flex items-center justify-between pt-4 text-xs text-muted-foreground font-vazirmatn">
      <span>
        نمایش صفحه {toPersianDigits(page)} از {toPersianDigits(totalPages)} (مجموع{" "}
        {toPersianDigits(total)} {itemLabel})
      </span>
      <Pagination className="mx-0 w-auto justify-end">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              disabled={page <= 1}
              onClick={() => {
                if (page > 1) onPageChange(page - 1);
              }}
              className="h-8 text-xs font-bold"
            />
          </PaginationItem>
          <PaginationItem>
            <PaginationNext
              disabled={page >= totalPages}
              onClick={() => {
                if (page < totalPages) onPageChange(page + 1);
              }}
              className="h-8 text-xs font-bold"
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}
