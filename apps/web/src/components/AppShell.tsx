"use client";

import Link from "next/link";
import type { Route } from "next";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { SurveyLevel, UserRole } from "@/lib/auth/types";

export interface ShellUserInfo {
  email: string;
  displayName?: string;
  level: SurveyLevel | null;
  role?: UserRole;
  goals?: string[];
}

interface AppShellProps {
  user: ShellUserInfo | null;
  children: React.ReactNode;
}

function mapDefaultLevel(level: SurveyLevel | null | undefined): string {
  if (level === "N5" || level === "N4" || level === "N3" || level === "N2" || level === "N1") {
    return level;
  }
  return "N5";
}

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const defaultLevel = mapDefaultLevel(user?.level);
  const navItems: Array<{ href: string; label: string; matchPrefix: string }> = [
    ...(user
      ? [{ href: "/home", label: "Tổng quan", matchPrefix: "/home" }]
      : [{ href: "/", label: "Giới thiệu", matchPrefix: "/" }]),
    { href: `/levels/${defaultLevel}`, label: "Giáo trình", matchPrefix: "/levels" },
    { href: "/read", label: "Đọc", matchPrefix: "/read" },
    { href: "/listen", label: "Nghe", matchPrefix: "/listen" },
    { href: "/practice", label: "Luyện tập", matchPrefix: "/practice" },
    { href: "/notebook", label: "Sổ từ", matchPrefix: "/notebook" },
    { href: "/speak", label: "Luyện nói", matchPrefix: "/speak" },
    ...(user
      ? [
          { href: "/progress", label: "Tiến độ", matchPrefix: "/progress" },
          { href: "/settings", label: "Cài đặt", matchPrefix: "/settings" },
        ]
      : []),
    ...(user?.role === "admin"
      ? [{ href: "/admin", label: "Quản trị", matchPrefix: "/admin" }]
      : []),
  ];

  const isActive = (item: { href: string; matchPrefix: string }) => {
    if (item.matchPrefix === "/") return pathname === "/";
    return pathname === item.matchPrefix || pathname.startsWith(`${item.matchPrefix}/`);
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <a href="#main-content" className="skip-link">
        Chuyển tới nội dung chính
      </a>

      <header className="sticky top-0 z-40 border-b border-[var(--color-line)] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href={(user ? "/home" : "/") as Route}
            className="flex items-center gap-2.5 text-[var(--color-ink)] no-underline shrink-0"
          >
            <span
              className="font-ja flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-brand)] text-xl font-bold text-white shadow-xs"
              lang="ja"
              aria-hidden="true"
            >
              言
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-base font-extrabold tracking-tight text-[var(--color-sky-dark)]">
                Kotoba
              </span>
              <span className="text-[11px] font-medium text-[var(--color-ink-muted)]">
                Học tiếng Nhật N5–N1
              </span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden lg:flex items-center gap-1 overflow-x-auto"
          >
            {navItems.map((item) => {
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href as Route}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? "bg-[var(--color-sky-soft)] text-[var(--color-sky-dark)]"
                      : "text-[var(--color-ink-muted)] hover:bg-[var(--color-sky-soft)]/60 hover:text-[var(--color-ink)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <div className="hidden sm:flex items-center gap-2">
                <span className="rounded-full border border-[var(--color-line)] bg-[var(--color-sky-soft)] px-3 py-1 text-xs font-bold text-[var(--color-sky-dark)]">
                  {user.level ?? "N5"}
                </span>
                <Link
                  href={"/settings" as Route}
                  className="rounded-lg border border-[var(--color-line)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-sky-soft)] max-w-[160px] truncate"
                  title={user.email}
                >
                  {user.displayName || user.email}
                </Link>
              </div>
            ) : (
              <Link
                href={"/login" as Route}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[var(--color-brand)] px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-[var(--color-brand-hover)]"
              >
                Đăng nhập
              </Link>
            )}

            <button
              type="button"
              className="inline-flex lg:hidden min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[var(--color-line)] bg-white text-[var(--color-ink)] hover:bg-[var(--color-sky-soft)]"
              aria-expanded={mobileOpen}
              aria-controls="kotoba-mobile-nav"
              aria-label={mobileOpen ? "Đóng menu điều hướng" : "Mở menu điều hướng"}
              onClick={() => setMobileOpen((prev) => !prev)}
            >
              <span aria-hidden="true" className="text-lg font-bold">
                {mobileOpen ? "✕" : "☰"}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <nav
            id="kotoba-mobile-nav"
            aria-label="Menu di động"
            className="lg:hidden border-t border-[var(--color-line)] bg-white px-4 py-3"
          >
            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => {
                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href as Route}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={`rounded-xl px-3 py-2.5 text-sm font-semibold ${
                      active
                        ? "bg-[var(--color-sky-soft)] text-[var(--color-sky-dark)]"
                        : "bg-[var(--color-canvas)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-[var(--color-line)] bg-white py-6 text-center text-xs text-[var(--color-ink-muted)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>
            <strong className="text-[var(--color-sky-dark)]">Kotoba</strong> — Nền tảng học tiếng Nhật N5–N1 dành cho người Việt.
          </p>
          <p className="font-ja text-sm text-[var(--color-sky)]" lang="ja">
            一歩ずつ、日本語へ。
          </p>
        </div>
      </footer>
    </div>
  );
}
