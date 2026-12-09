import type { Metadata } from "next";
import "@/styles/kotoba-login.css";

export const metadata: Metadata = {
  title: "Đăng nhập — Kotoba | Học tiếng Nhật N5–N1",
  description:
    "Đăng nhập không mật khẩu qua email OTP để học tiếng Nhật từ N5 đến N1, làm bài luyện thi JLPT và theo dõi tiến độ bằng AI.",
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
