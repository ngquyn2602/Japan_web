import { NextResponse } from "next/server";
import { createServerApiClient } from "@jpan/api-client";
import { getApiCookieHeaderFromStore, getServerUser } from "@/lib/auth/server";
import { getUserProgress } from "@/lib/data/app-store";

export async function GET() {
  const user = await getServerUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Vui lòng đăng nhập để xuất dữ liệu học tập." },
      { status: 401 },
    );
  }

  const cookieHeader = await getApiCookieHeaderFromStore();
  let apiExport: unknown = null;
  try {
    const client = createServerApiClient({ cookieHeader });
    const res = await client.GET("/api/v1/profile/export");
    const body = res.data as { data?: unknown } | undefined;
    if (res.response.ok && body && "data" in body) {
      apiExport = body.data ?? null;
    }
  } catch {
    // Non-fatal fallback during transition before all modules leave .data
  }

  const localProgress = await getUserProgress(user.id);
  const payload = {
    exportedAt: new Date().toISOString(),
    profile: {
      email: user.email,
      displayName: user.displayName,
      level: user.level,
      goals: user.goals,
      dailyGoalMinutes: user.dailyGoalMinutes ?? 20,
      showFurigana: user.showFurigana ?? true,
      emailReminders: user.emailReminders ?? false,
    },
    apiData: apiExport,
    progress: localProgress,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="kotoba-export.json"',
    },
  });
}
