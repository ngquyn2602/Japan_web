import { NextResponse } from "next/server";
import { getSessionTokenFromCookies } from "@/lib/auth/server";
import { updateUserSettings } from "@/lib/auth/service";

export async function PATCH(request: Request) {
  const token = await getSessionTokenFromCookies();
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
  const result = await updateUserSettings(token, {
    displayName: data.displayName,
    goals: data.goals,
    level: data.level,
    dailyGoalMinutes: data.dailyGoalMinutes,
    showFurigana: data.showFurigana,
    emailReminders: data.emailReminders,
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status },
    );
  }

  return NextResponse.json({
    ok: true,
    user: {
      email: result.user.email,
      displayName: result.user.displayName,
      goals: result.user.goals,
      level: result.user.level,
      dailyGoalMinutes: result.user.dailyGoalMinutes,
      showFurigana: result.user.showFurigana,
      emailReminders: result.user.emailReminders,
    },
  });
}
