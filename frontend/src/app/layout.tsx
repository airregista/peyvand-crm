import type { Metadata } from "next";
import { DirectionProvider } from "@radix-ui/react-direction";
import { Vazirmatn } from "next/font/google";
import { QueryProvider } from "@/lib/query-provider";
import { AuthProvider } from "@/lib/auth-context";
import { Toaster } from "@/components/ui/toast";
import "./globals.css";

// Constitution II: the UI renders exclusively in Vazirmatn, self-hosted via
// next/font (no runtime dependency on fonts.googleapis.com).
const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  display: "swap",
  variable: "--font-vazirmatn",
});

export const metadata: Metadata = {
  title: "سامانه مدیریت ارتباط با مشتریان پیوند | Peyvand CRM",
  description: "سامانه مدرن مدیریت ارتباط با مشتریان پیوند با رابط کاربری فارسی و دستیار هوش مصنوعی",
  icons: {
    icon: "/favicon.svg",
    apple: "/app-icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" className={`${vazirmatn.variable} h-full`}>
      <body className={`${vazirmatn.className} h-full bg-background font-vazirmatn text-foreground antialiased selection:bg-accent selection:text-accent-foreground`}>
        <DirectionProvider dir="rtl">
          <QueryProvider>
            <AuthProvider>
              {children}
              <Toaster />
            </AuthProvider>
          </QueryProvider>
        </DirectionProvider>
      </body>
    </html>
  );
}
