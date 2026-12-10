import { NextResponse } from "next/server";
import { createServerApiClient, extractApiErrorMessage } from "@jpan/api-client";
import {
  normalizeSurveyGoals,
  normalizeSurveyLevel,
  setTempProfilePrefs,
  toApiGoalValue,
} from "@/lib/auth/profile-temp";
import { getApiCookieHeaderFromStore, getServerUser } from "@/lib/auth/server";

export async function PATCH(request: Request) {
  const user = await getServerUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Vui lòng đăng nhập để cập nhật cài đặt." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Dữ liệu cài đặt không hợp lệ." },
      { status: 400 },
    );
  }

  const data = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const nextDisplayName =
    typeof data.displayName === "string"
      ? data.displayName.trim().slice(0, 60)
      : user.displayName;
  const parsedGoals =
    data.goals !== undefined ? normalizeSurveyGoals(data.goals) : user.goals;
  const parsedLevel =
    data.level !== undefined
      ? normalizeSurveyLevel(data.level) ?? user.level
      : user.level;
  const parsedDailyMinutes =
    typeof data.dailyGoalMinutes === "number" && Number.isFinite(data.dailyGoalMinutes)
      ? Math.min(180, Math.max(5, Math.round(data.dailyGoalMinutes)))
      : (user.dailyGoalMinutes ?? 20);
  const nextShowFurigana =
    typeof data.showFurigana === "boolean"
      ? data.showFurigana
      : (user.showFurigana ?? true);
  const nextEmailReminders =
    typeof data.emailReminders === "boolean"
      ? data.emailReminders
      : (user.emailReminders ?? false);

  if (parsedGoals.length > 0 && parsedLevel) {
    const cookieHeader = await getApiCookieHeaderFromStore();
    const client = createServerApiClient({ cookieHeader });
    const { error, response } = await client.POST("/api/v1/profile/survey", {
      body: {
        goals: parsedGoals.map(toApiGoalValue),
        level: parsedLevel,
        dailyGoalMinutes: parsedDailyMinutes,
      },
    });
    if (!response.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: extractApiErrorMessage(error, "Không thể lưu cài đặt lúc này."),
        },
        { status: response.status || 400 },
      );
    }
  }

  setTempProfilePrefs(user.id, {
    displayName: nextDisplayName,
    goals: parsedGoals,
    level: parsedLevel,
    dailyGoalMinutes: parsedDailyMinutes,
    showFurigana: nextShowFurigana,
    emailReminders: nextEmailReminders,
  });

  return NextResponse.json({
    ok: true,
    user: {
      email: user.email,
      displayName: nextDisplayName,
      goals: parsedGoals,
      level: parsedLevel,
      dailyGoalMinutes: parsedDailyMinutes,
      showFurigana: nextShowFurigana,
      emailReminders: nextEmailReminders,
    },
  });
}
