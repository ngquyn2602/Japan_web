"use client";

import React, { useId, useRef, useState } from "react";

const CLIENT_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SHOW_DEMO_HINT = process.env.NEXT_PUBLIC_DEMO_HINT === "true";

interface EmailStepProps {
  initialEmail: string;
  onSuccess: (email: string) => void;
}

export function EmailStep({ initialEmail, onSuccess }: EmailStepProps) {
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  const validateEmail = (value: string): string => {
    const trimmed = value.trim();
    if (!trimmed) {
      return "Bạn chưa nhập email. Vui lòng điền địa chỉ email để nhận mã đăng nhập.";
    }
    if (trimmed.includes("..") || !CLIENT_EMAIL_REGEX.test(trimmed)) {
      return "Email chưa đúng định dạng. Vui lòng nhập đúng dạng tên@miền.com (ví dụ: minh@gmail.com).";
    }
    return "";
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = validateEmail(email);
    if (validationError) {
      setError(validationError);
      inputRef.current?.focus();
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setError(
          data.error ??
            "Không thể gửi mã xác nhận lúc này. Vui lòng kiểm tra lại email và thử lại.",
        );
        return;
      }

      onSuccess(email.trim().toLowerCase());
    } catch {
      setError(
        "Mất kết nối tới máy chủ. Vui lòng kiểm tra mạng và bấm \"Gửi mã xác nhận\" lại.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Đăng nhập bằng email">
      <h1 className="kl2-step-title">Đăng nhập hoặc tạo tài khoản</h1>
      <p className="kl2-step-sub" id={hintId}>
        Nhập email để nhận mã xác nhận 6 chữ số (hiệu lực 5 phút).
      </p>

      <label htmlFor={inputId} className="kl2-field-label">
        Địa chỉ email
      </label>
      <input
        ref={inputRef}
        id={inputId}
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="ban@example.com"
        className="kl2-input"
        value={email}
        onChange={(event) => {
          setEmail(event.target.value);
          if (error) setError("");
        }}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${hintId} ${errorId}` : hintId}
        required
      />

      {error && (
        <div id={errorId} role="alert" className="kl2-alert-error">
          {error}
        </div>
      )}

      {SHOW_DEMO_HINT && (
        <div className="kl2-demo-hint">
          <span>
            Tài khoản giả định: <strong>demo@kotoba.vn</strong> (không cần mật khẩu)
          </span>
          <button
            type="button"
            className="kl2-demo-fill-btn"
            onClick={() => {
              setEmail("demo@kotoba.vn");
              setError("");
            }}
          >
            Điền nhanh
          </button>
        </div>
      )}

      <button
        type="submit"
        className="kl2-primary-btn"
        disabled={submitting}
        aria-busy={submitting}
      >
        {submitting ? "Đang gửi mã..." : "Gửi mã xác nhận"}
      </button>
    </form>
  );
}
