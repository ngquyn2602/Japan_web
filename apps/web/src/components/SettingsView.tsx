"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { logoutViaApi } from "@/lib/auth/browser-client";
import {
  SURVEY_GOALS,
  SURVEY_LEVELS,
  type SurveyGoal,
  type SurveyLevel,
} from "@/lib/auth/types";

interface SettingsViewProps {
  user: {
    email: string;
    displayName: string;
    level: SurveyLevel | null;
    goals: SurveyGoal[];
    dailyGoalMinutes: number;
    showFurigana: boolean;
    emailReminders: boolean;
  };
}

export function SettingsView({ user }: SettingsViewProps) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [level, setLevel] = useState<SurveyLevel>(user.level ?? "Mới bắt đầu");
  const [goals, setGoals] = useState<SurveyGoal[]>(user.goals);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(user.dailyGoalMinutes);
  const [showFurigana, setShowFurigana] = useState(user.showFurigana);
  const [emailReminders, setEmailReminders] = useState(user.emailReminders);

  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const toggleGoal = (goal: SurveyGoal) => {
    setGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal],
    );
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatusMessage(null);
    if (goals.length === 0) {
      setStatusMessage({
        type: "error",
        text: "Vui lòng chọn ít nhất một mục tiêu học tập.",
      });
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/profile/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          level,
          goals,
          dailyGoalMinutes,
          showFurigana,
          emailReminders,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!response.ok || !data.ok) {
        setStatusMessage({
          type: "error",
          text: data.error ?? "Không thể lưu cài đặt lúc này.",
        });
        return;
      }
      setStatusMessage({
        type: "ok",
        text: "Đã lưu cài đặt học tập và hồ sơ của bạn.",
      });
      router.refresh();
    } catch {
      setStatusMessage({
        type: "error",
        text: "Mất kết nối tới máy chủ khi lưu cài đặt.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logoutViaApi();
    router.push("/");
    router.refresh();
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      const response = await fetch("/api/profile/account", {
        method: "DELETE",
      });
      if (response.ok) {
        router.push("/");
        router.refresh();
      } else {
        setStatusMessage({
          type: "error",
          text: "Không thể xóa tài khoản lúc này. Vui lòng thử lại.",
        });
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
      <div>
        <span className="rounded-full bg-[var(--color-sky-soft)] px-3 py-1 text-xs font-extrabold text-[var(--color-sky-dark)]">
          Hồ sơ &amp; Tùy chọn cá nhân
        </span>
        <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[var(--color-ink)]">
          Cài đặt tài khoản Kotoba
        </h1>
        <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
          Tùy chỉnh mục tiêu học, cấp độ, hiển thị furigana, xuất dữ liệu hoặc quản lý tài khoản.
        </p>
      </div>

      {statusMessage && (
        <div
          role={statusMessage.type === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
            statusMessage.type === "error"
              ? "border-rose-300 bg-rose-50 text-rose-900"
              : "border-emerald-300 bg-emerald-50 text-emerald-900"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      <form
        onSubmit={(e) => void handleSave(e)}
        className="rounded-3xl border border-[var(--color-line)] bg-white p-6 shadow-xs space-y-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="text-xs font-bold text-[var(--color-ink-muted)]">
            Email tài khoản
            <input
              type="email"
              value={user.email}
              disabled
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--color-line)] bg-slate-100 px-3 text-sm text-slate-600"
            />
          </label>

          <label className="text-xs font-bold text-[var(--color-ink-muted)]">
            Tên hiển thị
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={60}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm font-semibold text-[var(--color-ink)]"
            />
          </label>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-xs font-bold uppercase text-[var(--color-ink-muted)]">
            Cấp độ mục tiêu
          </legend>
          <div className="flex flex-wrap gap-2">
            {SURVEY_LEVELS.map((lvl) => (
              <label
                key={lvl}
                className={`flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-bold ${
                  level === lvl
                    ? "border-[var(--color-sky)] bg-[var(--color-sky-soft)] text-[var(--color-sky-dark)]"
                    : "border-[var(--color-line)] bg-[var(--color-canvas)]"
                }`}
              >
                <input
                  type="radio"
                  name="settings-level"
                  checked={level === lvl}
                  onChange={() => setLevel(lvl)}
                  className="accent-[var(--color-brand)]"
                />
                <span>{lvl}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-xs font-bold uppercase text-[var(--color-ink-muted)]">
            Mục tiêu học tập (Chọn nhiều)
          </legend>
          <div className="flex flex-wrap gap-2">
            {SURVEY_GOALS.map((goal) => {
              const checked = goals.includes(goal);
              return (
                <label
                  key={goal}
                  className={`flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-bold ${
                    checked
                      ? "border-[var(--color-brand)] bg-[var(--color-brand-soft)] text-[var(--color-brand)]"
                      : "border-[var(--color-line)] bg-[var(--color-canvas)]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleGoal(goal)}
                    className="accent-[var(--color-brand)]"
                  />
                  <span>{goal}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="text-xs font-bold text-[var(--color-ink-muted)]">
            Mục tiêu học mỗi ngày (phút)
            <input
              type="number"
              min={5}
              max={240}
              step={5}
              value={dailyGoalMinutes}
              onChange={(e) =>
                setDailyGoalMinutes(Number.parseInt(e.target.value || "20", 10))
              }
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-3 text-sm font-bold text-[var(--color-ink)]"
            />
          </label>

          <label className="flex items-center gap-2.5 rounded-2xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3.5 text-xs font-bold text-[var(--color-ink)]">
            <input
              type="checkbox"
              checked={showFurigana}
              onChange={(e) => setShowFurigana(e.target.checked)}
              className="h-4 w-4 accent-[var(--color-brand)]"
            />
            <span>Mặc định bật Furigana trên chữ Hán</span>
          </label>

          <label className="flex items-center gap-2.5 rounded-2xl border border-[var(--color-line)] bg-[var(--color-canvas)] p-3.5 text-xs font-bold text-[var(--color-ink)]">
            <input
              type="checkbox"
              checked={emailReminders}
              onChange={(e) => setEmailReminders(e.target.checked)}
              className="h-4 w-4 accent-[var(--color-brand)]"
            />
            <span>Nhắc học nhẹ nhàng qua email</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[46px] rounded-xl bg-[var(--color-brand)] px-6 py-3 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)] disabled:opacity-60"
        >
          {saving ? "Đang lưu..." : "Lưu thay đổi"}
        </button>
      </form>

      {/* Export, Logout, Delete Account */}
      <section
        aria-label="Quản lý dữ liệu và tài khoản"
        className="rounded-3xl border border-[var(--color-line)] bg-white p-6 space-y-4"
      >
        <h2 className="text-base font-extrabold text-[var(--color-ink)]">
          Dữ liệu &amp; Tài khoản
        </h2>

        <div className="flex flex-wrap gap-3">
          <a
            href="/api/profile/export"
            download="kotoba-export.json"
            className="inline-flex min-h-[42px] items-center rounded-xl border border-[var(--color-sky)] bg-white px-4 py-2 text-xs font-bold text-[var(--color-sky-dark)] hover:bg-[var(--color-sky-soft)]"
          >
            Xuất dữ liệu học tập (JSON)
          </a>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="min-h-[42px] rounded-xl border border-[var(--color-line)] bg-[var(--color-canvas)] px-4 py-2 text-xs font-bold text-[var(--color-ink)] hover:bg-slate-100"
          >
            Đăng xuất
          </button>

          {!confirmDelete && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="min-h-[42px] rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100"
            >
              Xóa tài khoản
            </button>
          )}
        </div>

        {confirmDelete && (
          <div
            role="alertdialog"
            aria-label="Xác nhận xóa tài khoản"
            className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-4 text-xs text-rose-950 space-y-3"
          >
            <p className="font-bold">
              Bạn chắc chắn muốn xóa tài khoản? Toàn bộ Sổ từ, lịch sử luyện tập và tiến độ sẽ bị xóa vĩnh viễn.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDeleteAccount()}
                className="min-h-[38px] rounded-xl bg-rose-700 px-4 py-1.5 font-bold text-white"
              >
                {deleting ? "Đang xóa..." : "Xác nhận xóa vĩnh viễn"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-[38px] rounded-xl border border-[var(--color-line)] bg-white px-4 py-1.5 font-bold text-[var(--color-ink)]"
              >
                Hủy
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
