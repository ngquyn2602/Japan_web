import Link from "next/link";
import { redirect } from "next/navigation";
import type { Route } from "next";
import { AdminConsole } from "@/components/AdminConsole";
import { AppShell } from "@/components/AppShell";
import { getAiConfigStatus } from "@/lib/ai/client";
import { getServerUser } from "@/lib/auth/server";
import {
  getAdminOverviewStats,
  listAdminArticles,
  listLicensedImports,
} from "@/lib/data/admin-service";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getServerUser();
  if (!user) {
    redirect("/login?next=/admin" as Route);
  }

  if (user.role !== "admin") {
    return (
      <AppShell
        user={{
          email: user.email,
          displayName: user.displayName,
          level: user.level,
          role: user.role,
          goals: user.goals,
        }}
      >
        <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
          <div className="rounded-3xl border-2 border-amber-300 bg-white p-8 space-y-4">
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
              403 · Quyền quản trị
            </span>
            <h1 className="text-2xl font-extrabold text-[var(--color-ink)]">
              Tài khoản này chưa có quyền quản trị
            </h1>
            <p className="text-sm text-[var(--color-ink-muted)]">
              Để truy cập khu vực quản trị, hãy thêm email <strong>{user.email}</strong> vào biến môi trường{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5">ADMIN_EMAILS</code> trên máy chủ và khởi động lại ứng dụng.
            </p>
            <Link
              href={"/home" as Route}
              className="inline-flex min-h-[42px] items-center rounded-xl bg-[var(--color-brand)] px-5 py-2 text-sm font-bold text-white"
            >
              Về trang chủ học tập
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const [stats, articles, imports] = await Promise.all([
    getAdminOverviewStats(),
    listAdminArticles(),
    listLicensedImports(),
  ]);

  return (
    <AppShell
      user={{
        email: user.email,
        displayName: user.displayName,
        level: user.level,
        role: user.role,
        goals: user.goals,
      }}
    >
      <AdminConsole
        aiStatus={getAiConfigStatus()}
        initialStats={stats}
        initialArticles={articles}
        initialImports={imports}
      />
    </AppShell>
  );
}
