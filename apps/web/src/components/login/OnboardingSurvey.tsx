"use client";

import React, { useId, useState } from "react";
import {
  SURVEY_GOALS,
  SURVEY_LEVELS,
  type SurveyGoal,
  type SurveyLevel,
} from "@/lib/auth/types";

interface OnboardingSurveyProps {
  email: string;
  onComplete: (level: SurveyLevel) => void;
}

export function OnboardingSurvey({ email, onComplete }: OnboardingSurveyProps) {
  const [selectedGoals, setSelectedGoals] = useState<SurveyGoal[]>([]);
  const [selectedLevel, setSelectedLevel] = useState<SurveyLevel | "">("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const errorId = useId();

  const toggleGoal = (goal: SurveyGoal) => {
    setError("");
    setSelectedGoals((current) =>
      current.includes(goal)
        ? current.filter((item) => item !== goal)
        : [...current, goal],
    );
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (selectedGoals.length === 0) {
      setError(
        "Bạn chưa chọn mục tiêu học tập. Vui lòng chọn ít nhất 1 mục tiêu phù hợp với bạn.",
      );
      return;
    }
    if (!selectedLevel) {
      setError(
        "Bạn chưa chọn trình độ hiện tại. Vui lòng chọn một mức từ Mới bắt đầu đến N1.",
      );
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/profile/survey", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goals: selectedGoals, level: selectedLevel }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setError(
          data.error ??
            "Không thể lưu khảo sát lúc này. Vui lòng thử bấm lưu lại.",
        );
        return;
      }

      onComplete(selectedLevel);
    } catch {
      setError(
        "Mất kết nối tới máy chủ khi lưu hồ sơ. Vui lòng kiểm tra mạng và thử lại.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Khảo sát lộ trình học tiếng Nhật">
      <h1 className="kl2-step-title">Chào mừng bạn tới Kotoba!</h1>
      <p className="kl2-step-sub">
        Hoàn thành nhanh 2 câu hỏi cho <strong>{email}</strong> để AI gợi ý lộ trình phù hợp.
      </p>

      <fieldset className="kl2-survey-fieldset">
        <legend className="kl2-survey-legend">
          1. Mục tiêu học tiếng Nhật của bạn là gì? (Chọn nhiều)
        </legend>
        <div className="kl2-chip-grid">
          {SURVEY_GOALS.map((goal) => {
            const checked = selectedGoals.includes(goal);
            return (
              <label
                key={goal}
                className={`kl2-choice-pill ${checked ? "is-selected" : ""}`}
              >
                <input
                  type="checkbox"
                  name="goals"
                  value={goal}
                  checked={checked}
                  onChange={() => toggleGoal(goal)}
                  className="kl2-choice-input"
                />
                <span>{checked ? "✓ " : ""}{goal}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="kl2-survey-fieldset">
        <legend className="kl2-survey-legend">
          2. Trình độ tiếng Nhật hiện tại của bạn?
        </legend>
        <div className="kl2-chip-grid">
          {SURVEY_LEVELS.map((lvl) => {
            const checked = selectedLevel === lvl;
            return (
              <label
                key={lvl}
                className={`kl2-choice-pill ${checked ? "is-selected" : ""}`}
              >
                <input
                  type="radio"
                  name="level"
                  value={lvl}
                  checked={checked}
                  onChange={() => {
                    setSelectedLevel(lvl);
                    setError("");
                  }}
                  className="kl2-choice-input"
                />
                <span>{lvl}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {error && (
        <div id={errorId} role="alert" className="kl2-alert-error">
          {error}
        </div>
      )}

      <button
        type="submit"
        className="kl2-primary-btn"
        disabled={submitting}
        aria-busy={submitting}
      >
        {submitting ? "Đang lưu lộ trình..." : "Lưu lộ trình & Bắt đầu học"}
      </button>
    </form>
  );
}
