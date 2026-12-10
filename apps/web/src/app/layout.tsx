import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kotoba — Nền tảng học tiếng Nhật N5–N1 cho người Việt",
  description:
    "Học tiếng Nhật có lộ trình từ N5 đến N1, luyện đọc, nghe, nói, Hán tự, Sổ từ SRS và bài mẫu miễn phí cho người Việt.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f4faff",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // External browser extensions / scripts (e.g. injecting class="mdl-js") mutate <html> before React hydrates.
    <html lang="vi" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=DotGothic16&display=swap"
        />
      </head>
      <body className="min-h-dvh bg-canvas text-ink antialiased">{children}</body>
    </html>
  );
}
