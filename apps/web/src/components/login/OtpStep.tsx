"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";

const OTP_LENGTH = 6;
const RESEND_SECONDS = 45;
const SHOW_DEMO_HINT = process.env.NEXT_PUBLIC_DEMO_HINT === "true";

interface OtpStepProps {
  email: string;
  onChangeEmail: () => void;
  onVerified: (isNew: boolean) => void;
}

export function OtpStep({
  email,
  onChangeEmail,
  onVerified,
}: OtpStepProps) {
  const [digits, setDigits] = useState<string[]>(() => Array(OTP_LENGTH).fill(""));
  const [countdown, setCountdown] = useState(RESEND_SECONDS);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const submittedCodeRef = useRef<string | null>(null);
  const groupLabelId = useId();
  const errorId = useId();

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  const submitCode = useCallback(
    async (code: string) => {
      if (submitting || submittedCodeRef.current === code) return;
      submittedCodeRef.current = code;
      setSubmitting(true);
      setError("");

      try {
        const response = await fetch("/api/auth/verify-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, code }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          ok?: boolean;
          isNew?: boolean;
          error?: string;
        };

        if (!response.ok || !data.ok) {
          submittedCodeRef.current = null;
          setError(
            data.error ??
              "Mã xác nhận chưa đúng hoặc đã hết hạn. Vui lòng kiểm tra lại mã 6 số hoặc bấm \"Gửi lại mã\".",
          );
          return;
        }

        onVerified(Boolean(data.isNew));
      } catch {
        submittedCodeRef.current = null;
        setError(
          "Không thể kết nối máy chủ để xác thực mã. Vui lòng kiểm tra mạng và thử lại.",
        );
      } finally {
        setSubmitting(false);
      }
    },
    [email, onVerified, submitting],
  );

  const applyDigits = (nextDigits: string[]) => {
    setDigits(nextDigits);
    setError("");
    const joined = nextDigits.join("");
    if (joined.length === OTP_LENGTH && /^\d{6}$/.test(joined)) {
      void submitCode(joined);
    }
  };

  const handleChange = (index: number, rawValue: string) => {
    const clean = rawValue.replace(/\D/g, "");
    if (!clean) {
      const next = [...digits];
      next[index] = "";
      submittedCodeRef.current = null;
      setDigits(next);
      return;
    }

    if (clean.length > 1) {
      const next = [...digits];
      for (let i = 0; i < clean.length && index + i < OTP_LENGTH; i += 1) {
        next[index + i] = clean[i];
      }
      const focusIdx = Math.min(index + clean.length, OTP_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      applyDigits(next);
      return;
    }

    const next = [...digits];
    next[index] = clean;
    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
    applyDigits(next);
  };

  const handleKeyDown = (
    index: number,
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key === "Backspace") {
      if (digits[index]) {
        const next = [...digits];
        next[index] = "";
        submittedCodeRef.current = null;
        setDigits(next);
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = "";
        submittedCodeRef.current = null;
        setDigits(next);
        inputRefs.current[index - 1]?.focus();
      }
      event.preventDefault();
      return;
    }

    if (event.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
      event.preventDefault();
    } else if (event.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
      event.preventDefault();
    }
  };

  const handlePaste = (
    index: number,
    event: React.ClipboardEvent<HTMLInputElement>,
  ) => {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    event.preventDefault();

    const next =
      pasted.length >= OTP_LENGTH
        ? pasted.slice(0, OTP_LENGTH).split("")
        : [...digits];

    if (pasted.length < OTP_LENGTH) {
      for (let i = 0; i < pasted.length && index + i < OTP_LENGTH; i += 1) {
        next[index + i] = pasted[i];
      }
    }

    const targetIndex =
      pasted.length >= OTP_LENGTH
        ? OTP_LENGTH - 1
        : Math.min(index + pasted.length, OTP_LENGTH - 1);
    inputRefs.current[targetIndex]?.focus();
    applyDigits(next);
  };

  const handleResend = async () => {
    if (countdown > 0 || resending) return;
    setResending(true);
    setError("");
    submittedCodeRef.current = null;

    try {
      const response = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        retryAfterSeconds?: number;
      };

      if (!response.ok || !data.ok) {
        if (typeof data.retryAfterSeconds === "number" && data.retryAfterSeconds > 0) {
          setCountdown(data.retryAfterSeconds);
        }
        setError(
          data.error ??
            "Không thể gửi lại mã lúc này. Vui lòng đợi giây lát rồi thử lại.",
        );
        return;
      }

      setDigits(Array(OTP_LENGTH).fill(""));
      setCountdown(RESEND_SECONDS);
      inputRefs.current[0]?.focus();
    } catch {
      setError(
        "Mất kết nối mạng khi gửi lại mã. Vui lòng kiểm tra kết nối và thử lại.",
      );
    } finally {
      setResending(false);
    }
  };

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = digits.join("");
    if (code.length < OTP_LENGTH) {
      setError(
        "Bạn chưa nhập đủ 6 chữ số. Vui lòng điền đầy đủ 6 ô mã xác nhận.",
      );
      const firstEmpty = digits.findIndex((digit) => !digit);
      inputRefs.current[firstEmpty === -1 ? 0 : firstEmpty]?.focus();
      return;
    }
    submittedCodeRef.current = null;
    void submitCode(code);
  };

  return (
    <form onSubmit={handleFormSubmit} noValidate aria-label="Nhập mã OTP 6 chữ số">
      <h1 className="kl2-step-title">Nhập mã xác nhận 6 số</h1>
      <p className="kl2-step-sub">
        Mã đã được gửi tới <strong>{email}</strong>. Bạn có thể dán toàn bộ mã 6 chữ số vào ô đầu tiên.
      </p>

      <div id={groupLabelId} className="kl2-field-label">
        Mã xác nhận OTP
      </div>
      <div
        role="group"
        aria-labelledby={groupLabelId}
        aria-describedby={error ? errorId : undefined}
        className="kl2-otp-grid"
      >
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            autoComplete={index === 0 ? "one-time-code" : "off"}
            aria-label={`Chữ số thứ ${index + 1} trong 6 chữ số OTP`}
            aria-invalid={Boolean(error)}
            className="kl2-otp-box"
            value={digit}
            disabled={submitting}
            onChange={(event) => handleChange(index, event.target.value)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onPaste={(event) => handlePaste(index, event)}
          />
        ))}
      </div>

      {error && (
        <div id={errorId} role="alert" className="kl2-alert-error">
          {error}
        </div>
      )}

      {SHOW_DEMO_HINT && (
        <div className="kl2-demo-hint">
          <span>
            Mã OTP giả định (Dev): <strong className="kl2-font-ja">123456</strong>
          </span>
          <button
            type="button"
            className="kl2-demo-fill-btn"
            disabled={submitting}
            onClick={() => applyDigits("123456".split(""))}
          >
            Điền 123456
          </button>
        </div>
      )}

      <button
        type="submit"
        className="kl2-primary-btn"
        disabled={submitting}
        aria-busy={submitting}
      >
        {submitting ? "Đang xác thực..." : "Xác nhận đăng nhập"}
      </button>

      <div className="kl2-otp-actions">
        <button
          type="button"
          className="kl2-secondary-btn"
          disabled={countdown > 0 || resending}
          onClick={() => void handleResend()}
        >
          {resending
            ? "Đang gửi lại..."
            : countdown > 0
              ? `Gửi lại mã (${countdown}s)`
              : "Gửi lại mã"}
        </button>

        <button
          type="button"
          className="kl2-secondary-btn"
          onClick={onChangeEmail}
          disabled={submitting}
        >
          Đổi email
        </button>
      </div>
    </form>
  );
}
