import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kotoba News — Đọc tin Nhật, học tiếng Nhật",
  description:
    "Luyện đọc tin tiếng Nhật theo cấp độ JLPT, tra từ vựng theo ngữ cảnh và kiểm tra đọc hiểu.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f7f6f2",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="min-h-dvh bg-canvas text-ink antialiased">{children}</body>
    </html>
  );
}
