import { NextResponse } from "next/server";
import { createServerApiClient, extractApiErrorMessage } from "@jpan/api-client";
import {
  normalizeSurveyGoals,
  normalizeSurveyLevel,
  setTempProfilePrefs,
  toApiGoalValue,
} from "@/lib/auth/profile-temp";
import { getApiCookieHeaderFromStore, getServerUser } from "@/lib/auth/server";

export async function POST(request: Request) {
  const user = await getServerUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Dữ liệu khảo sát không hợp lệ. Vui lòng gửi lại." },
      { status: 400 },
    );
  }

  const rawGoals =
    body && typeof body === "object" && "goals" in body ? body.goals : undefined;
  const rawLevel =
    body && typeof body === "object" && "level" in body ? body.level : undefined;

  const goals = normalizeSurveyGoals(rawGoals);
  const level = normalizeSurveyLevel(rawLevel);
  if (goals.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error: "Vui lòng chọn ít nhất một mục tiêu học tập phù hợp với bạn.",
      },
      { status: 400 },
    );
  }
  if (!level) {
    return NextResponse.json(
      {
        ok: false,
        error: "Trình độ chưa hợp lệ. Vui lòng chọn một mức từ Mới bắt đầu đến N1.",
      },
      { status: 400 },
    );
  }

  const cookieHeader = await getApiCookieHeaderFromStore();
  const client = createServerApiClient({ cookieHeader });
  const { error, response } = await client.POST("/api/v1/profile/survey", {
    body: {
      goals: goals.map(toApiGoalValue),
      level,
      dailyGoalMinutes: user.dailyGoalMinutes ?? 20,
    },
  });

  if (!response.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: extractApiErrorMessage(
          error,
          "Không thể lưu khảo sát lúc này. Vui lòng thử lại.",
        ),
      },
      { status: response.status || 400 },
    );
  }

  setTempProfilePrefs(user.id, { goals, level });

  return NextResponse.json({
    ok: true,
    profile: {
      goals,
      level,
      onboardingCompleted: true,
    },
  });
}
