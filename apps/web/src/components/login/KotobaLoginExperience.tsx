"use client";

import Link from "next/link";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import React, { useId, useState } from "react";
import type { SurveyLevel } from "@/lib/auth/types";
import { EmailStep } from "./EmailStep";
import { OnboardingSurvey } from "./OnboardingSurvey";
import { OtpStep } from "./OtpStep";
import { PixelBackgroundMedia } from "./PixelBackgroundMedia";
import { PixelSakuraCanvas } from "./PixelSakuraCanvas";
import { RedPandaMascot } from "./RedPandaMascot";

type LoginPhase = "email" | "otp" | "survey";

const JLPT_PILLS = ["N5", "N4", "N3", "N2", "N1"] as const;

function mapSurveyLevelToReaderLevel(level: SurveyLevel): string {
  if (
    level === "N5" ||
    level === "N4" ||
    level === "N3" ||
    level === "N2" ||
    level === "N1"
  ) {
    return level;
  }
  return "N5";
}

interface KotobaLoginExperienceProps {
  nextPath?: string;
  initialPhase?: LoginPhase;
  initialEmail?: string;
}

export function KotobaLoginExperience({
  nextPath = "/home",
  initialPhase = "email",
  initialEmail = "",
}: KotobaLoginExperienceProps) {
  const router = useRouter();
  const [phase, setPhase] = useState<LoginPhase>(initialPhase);
  const [email, setEmail] = useState(initialEmail);
  const [showContact, setShowContact] = useState(false);

  const contactId = useId();
  const safeTarget =
    nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/home";

  const handleOtpSent = (normalizedEmail: string) => {
    setEmail(normalizedEmail);
    setPhase("otp");
  };

  const handleOtpVerified = (isNew: boolean) => {
    if (isNew) {
      setPhase("survey");
      return;
    }
    router.push(safeTarget as Route);
  };

  const handleSurveyComplete = (level: SurveyLevel) => {
    const mapped = mapSurveyLevelToReaderLevel(level);
    try {
      window.localStorage.setItem("kotoba-level", mapped);
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
    router.push(safeTarget as Route);
  };

  return (
    <div className="kotoba-login-v2">
      <PixelBackgroundMedia
        src="/images/kotoba-harbor-hd.jpg"
        naturalWidth={1376}
        naturalHeight={768}
      />

      <div className="kl2-scrim" aria-hidden="true" />

      <PixelSakuraCanvas />

      <div className="kl2-shell">
        <header className="kl2-header">
          <Link
            href="/"
            className="kl2-brand"
            aria-label="Kotoba, về trang chủ học tiếng Nhật"
          >
            <span className="kl2-brand-mark kl2-font-ja" lang="ja">
              言
            </span>
            <span className="kl2-brand-name">Kotoba</span>
          </Link>

          <nav className="kl2-nav" aria-label="Điều hướng Kotoba">
            <Link href="/" className="kl2-nav-link">
              Giới thiệu
            </Link>
            <Link href={"/levels/N5" as Route} className="kl2-nav-link">
              Bài mẫu N5–N1
            </Link>
            <button
              type="button"
              className="kl2-nav-link"
              aria-expanded={showContact}
              aria-controls={contactId}
              onClick={() => setShowContact((prev) => !prev)}
            >
              Liên hệ
            </button>
          </nav>
        </header>

        <main className="kl2-main">
          <div className="kl2-left-stack">
            <p className="kl2-slogan" lang="ja">
              一歩ずつ、日本語へ。
            </p>
            <p className="kl2-subline">
              Mỗi ngày một chút, từng bậc từ N5 đến N1.
            </p>

            <ul className="kl2-level-pills" aria-label="Các cấp độ học từ N5 đến N1">
              {JLPT_PILLS.map((lvl) => (
                <li key={lvl} className="kl2-level-pill" lang="ja">
                  {lvl}
                </li>
              ))}
            </ul>

            <div className="kl2-card-stage">
              <div className="kl2-mascot-wrap" aria-hidden="true">
                <RedPandaMascot
                  className="kl2-mascot-svg"
                  mood={phase === "otp" || phase === "survey" ? "happy" : "idle"}
                  variant="pixel"
                />
              </div>

              <section className="kl2-glass-card" aria-label="Biểu mẫu đăng nhập Kotoba">
                {phase === "email" && (
                  <EmailStep initialEmail={email} onSuccess={handleOtpSent} />
                )}

                {phase === "otp" && (
                  <OtpStep
                    email={email}
                    onChangeEmail={() => setPhase("email")}
                    onVerified={handleOtpVerified}
                  />
                )}

                {phase === "survey" && (
                  <OnboardingSurvey
                    email={email}
                    onComplete={handleSurveyComplete}
                  />
                )}
              </section>
            </div>

            {showContact && (
              <aside
                id={contactId}
                className="kl2-contact-popover"
                aria-label="Thông tin liên hệ Kotoba"
              >
                <strong>Liên hệ hỗ trợ Kotoba:</strong>{" "}
                <a
                  href="mailto:support@kotoba.vn"
                  style={{ color: "#7dd3fc", fontWeight: 700 }}
                >
                  support@kotoba.vn
                </a>{" "}
                · Hỗ trợ lộ trình N5–N1 và luyện thi JLPT mỗi ngày.
              </aside>
            )}
          </div>
        </main>

        <footer className="kl2-footer" lang="ja">
          言葉の旅へようこそ
        </footer>
      </div>
    </div>
  );
}
