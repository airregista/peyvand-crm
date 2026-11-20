import type { Metadata } from "next";
import { QueryProvider } from "@/lib/query-provider";
import { AuthProvider } from "@/lib/auth-context";
import { Toaster } from "@/components/ui/toast";
import "./globals.css";

export const metadata: Metadata = {
  title: "سامانه مدیریت ارتباط با مشتریان پیوند | Peyvand CRM",
  description: "سامانه مدرن مدیریت ارتباط با مشتریان پیوند با رابط کاربری فارسی و دستیار هوش مصنوعی",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" className="h-full">
      <body className="h-full bg-background font-vazirmatn text-foreground antialiased selection:bg-accent selection:text-accent-foreground">
        <QueryProvider>
          <AuthProvider>
            {children}
            <Toaster />
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
