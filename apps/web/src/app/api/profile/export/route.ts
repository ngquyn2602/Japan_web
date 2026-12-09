import { NextResponse } from "next/server";
import { getServerUser } from "@/lib/auth/server";
import { getUserProgress } from "@/lib/data/app-store";

export async function GET() {
  const user = await getServerUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Vui lòng đăng nhập để xuất dữ liệu học tập." },
      { status: 401 },
    );
  }

  const progress = await getUserProgress(user.id);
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
    progress,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="kotoba-export.json"',
    },
  });
}
