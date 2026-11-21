/**
 * Centralized Persian Label & Status Maps
 * Reference: specs/011-frontend-ux-consistency-and-rtl/contracts/constants-and-labels-contract.md
 */

export const statusLabelMap: Record<
  string,
  {
    label: string;
    variant: "default" | "secondary" | "accent" | "success" | "warning" | "destructive";
  }
> = {
  new: { label: "جدید", variant: "accent" },
  contacted: { label: "تماس اولیه", variant: "secondary" },
  qualified: { label: "واجد شرایط", variant: "warning" },
  converted: { label: "تبدیل شده", variant: "success" },
  lost: { label: "رد شده", variant: "destructive" },
};

export const priorityLabelMap: Record<string, { label: string; color: string }> = {
  urgent: { label: "فوری", color: "text-destructive bg-destructive/10 border-destructive/20" },
  high: { label: "بالا", color: "text-warning bg-warning/10 border-warning/20" },
  medium: { label: "متوسط", color: "text-info bg-info/10 border-info/20" },
  low: { label: "پایین", color: "text-muted-foreground bg-muted border-border" },
};

export const roleLabelMap: Record<string, string> = {
  admin: "مدیر سیستم",
  sales_manager: "مدیر فروش",
  sales_agent: "کارشناس فروش",
};

export const campaignStatusMap: Record<
  string,
  {
    label: string;
    variant: "default" | "secondary" | "accent" | "success" | "warning" | "destructive";
  }
> = {
  draft: { label: "پیش‌نویس", variant: "secondary" },
  queued: { label: "در صف ارسال", variant: "warning" },
  sending: { label: "در حال ارسال", variant: "accent" },
  completed: { label: "پایان یافته", variant: "success" },
  failed: { label: "ناموفق", variant: "destructive" },
};
