import Link from "next/link";
import type { Route } from "next";
import { Pon } from "./Pon";

interface LoginGateBannerProps {
  title?: string;
  description?: string;
  nextPath?: string;
  compact?: boolean;
  noMargin?: boolean;
}

export function LoginGateBanner({
  title = "Đăng nhập để học tiếp và lưu tiến độ của bạn",
  description = "Tạo tài khoản miễn phí chỉ với email và mã OTP 6 số — không cần mật khẩu.",
  nextPath = "/home",
  compact = false,
  noMargin = false,
}: LoginGateBannerProps) {
  const encodedNext = encodeURIComponent(nextPath);
  const loginHref = `/login?next=${encodedNext}` as Route;

  const marginClass = noMargin ? "mt-0" : compact ? "mt-6" : "mt-8";

  return (
    <section
      aria-label="Mời đăng nhập Kotoba"
      className={`relative overflow-visible rounded-2xl border-2 border-[var(--color-line)] bg-white shadow-sm ${marginClass} ${
        compact ? "p-4 sm:p-6" : "p-6 sm:p-8"
      }`}
    >
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
          <div className="relative shrink-0 self-center sm:self-center md:-mt-12 md:-ml-2">
            <Pon
              state="celebrate"
              streakDays={0}
              showSpeechBubble={false}
              sizeClassName="w-20 sm:w-24 md:w-28"
            />
          </div>
          <div>
            <p className="text-[13px] font-extrabold uppercase tracking-wider text-[var(--color-sky-dark)]">
              Dành cho học viên Kotoba
            </p>
            <h2 className="mt-2 text-lg sm:text-xl font-extrabold text-[var(--color-ink)]">
              {title}
            </h2>
            <p className="mt-2 text-sm leading-[1.6] text-[var(--kotoba-text-body)]">
              {description}
            </p>
            <ul
              aria-label="Quyền lợi khi đăng nhập Kotoba"
              className="mt-4 flex flex-col gap-2 text-sm text-[var(--color-ink)] sm:flex-row sm:flex-wrap sm:gap-x-6 sm:gap-y-2"
            >
              <li className="inline-flex items-center gap-2 font-medium leading-[1.5]">
                <span
                  aria-hidden="true"
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#dcfce7] text-xs font-extrabold text-[#14532d]"
                >
                  ✓
                </span>
                <span>Mở bài học tiếp theo</span>
              </li>
              <li className="inline-flex items-center gap-2 font-medium leading-[1.5]">
                <span
                  aria-hidden="true"
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#dcfce7] text-xs font-extrabold text-[#14532d]"
                >
                  ✓
                </span>
                <span>Lưu tiến độ &amp; sổ từ</span>
              </li>
              <li className="inline-flex items-center gap-2 font-medium leading-[1.5]">
                <span
                  aria-hidden="true"
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#dcfce7] text-xs font-extrabold text-[#14532d]"
                >
                  ✓
                </span>
                <span>Tạo lộ trình cá nhân</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="shrink-0">
          <Link
            href={loginHref}
            className="inline-flex min-h-[44px] w-full md:w-auto items-center justify-center rounded-xl bg-[var(--color-sky-dark)] px-6 py-3 text-sm font-bold text-white shadow-xs transition-all hover:bg-[var(--color-ink)] active:scale-[0.98] active:bg-[#071a30]"
          >
            Đăng nhập / Tạo tài khoản
          </Link>
        </div>
      </div>
    </section>
  );
}
