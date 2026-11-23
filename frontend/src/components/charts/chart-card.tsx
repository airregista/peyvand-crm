"use client";

import React, { useRef } from "react";
import { Download, Image as ImageIcon, FileCode, Printer } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { exportPng, exportSvg } from "@/lib/chart-export";
import { cn } from "@/lib/utils";

// FR-011 export naming: {chart-id}-{date-slug} (Gregorian digits, filesystem-safe)
function exportDateSlug(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export interface ChartCardProps {
  title: string;
  subtitle?: string;
  dateFilterBadge?: string;
  exportFilename?: string;
  allowPrint?: boolean;
  allowExport?: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function ChartCard({
  title,
  subtitle,
  dateFilterBadge,
  exportFilename = "chart",
  allowPrint = true,
  allowExport = true,
  action,
  children,
  className,
}: ChartCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const getSvgElement = (): SVGSVGElement | null => {
    if (!containerRef.current) return null;
    return containerRef.current.querySelector("svg");
  };

  const handleExportPng = async () => {
    const svg = getSvgElement();
    if (svg) {
      await exportPng(svg, `${exportFilename}-${exportDateSlug()}.png`);
    }
  };

  const handleExportSvg = () => {
    const svg = getSvgElement();
    if (svg) {
      exportSvg(svg, `${exportFilename}-${exportDateSlug()}.svg`);
    }
  };

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  return (
    <Card className={cn("overflow-hidden border-border bg-card", className)}>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <CardTitle className="text-base sm:text-lg font-bold text-foreground">
              {title}
            </CardTitle>
            {dateFilterBadge && (
              <Badge variant="secondary" className="text-[11px] font-medium">
                {dateFilterBadge}
              </Badge>
            )}
          </div>
          {subtitle && (
            <CardDescription className="text-xs text-muted-foreground">
              {subtitle}
            </CardDescription>
          )}
        </div>

        <div className="flex items-center gap-1.5 self-end sm:self-auto print:hidden">
          {action}

          {allowExport && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportPng}
                title="دانلود تصویر PNG (کیفیت بالا)"
                aria-label="دانلود تصویر PNG"
                className="h-8 px-2.5 text-xs gap-1"
              >
                <ImageIcon className="h-3.5 w-3.5 text-muted-foreground" />
                <span>PNG</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportSvg}
                title="دانلود وکتور SVG"
                aria-label="دانلود وکتور SVG"
                className="h-8 px-2.5 text-xs gap-1"
              >
                <FileCode className="h-3.5 w-3.5 text-muted-foreground" />
                <span>SVG</span>
              </Button>
            </>
          )}

          {allowPrint && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handlePrint}
              title="چاپ نمودار"
              aria-label="چاپ نمودار"
              className="h-8 w-8 p-0"
            >
              <Printer className="h-3.5 w-3.5 text-muted-foreground" />
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent ref={containerRef} className="pt-2">
        {children}
      </CardContent>
    </Card>
  );
}
