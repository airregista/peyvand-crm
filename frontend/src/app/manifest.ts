import type { MetadataRoute } from "next";

// Spec 010 US3/AC2: PWA manifest serving the official squircle app icon.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "سامانه مدیریت ارتباط با مشتریان پیوند",
    short_name: "پیوند CRM",
    start_url: "/dashboard",
    display: "standalone",
    dir: "rtl",
    lang: "fa",
    icons: [
      {
        src: "/app-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
