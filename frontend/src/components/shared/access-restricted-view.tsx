"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, ArrowRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface AccessRestrictedViewProps {
  title?: string;
  description?: string;
  actionText?: string;
  actionHref?: string;
}

export function AccessRestrictedView({
  title = "دسترسی محدود شده است",
  description = "شما مجوز دسترسی به این بخش را ندارید. دسترسی به این امکانات نیازمند سطح کاربری بالاتر است.",
  actionText = "بازگشت به پیشخوان",
  actionHref = "/dashboard",
}: AccessRestrictedViewProps) {
  const router = useRouter();

  return (
    <div
      className="flex items-center justify-center min-h-[50vh] p-4 font-vazirmatn"
      role="alert"
    >
      <Card className="w-full max-w-md text-center p-6 border-destructive/20 bg-card shadow-sm space-y-4">
        <CardHeader className="p-0 space-y-3">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <CardTitle className="text-base font-extrabold text-foreground">
            {title}
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground leading-relaxed">
            {description}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 pt-2 flex justify-center">
          <Button
            variant="outline"
            onClick={() => router.push(actionHref)}
            className="gap-2 text-xs font-bold"
          >
            <ArrowRight className="h-4 w-4" />
            <span>{actionText}</span>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
