import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getUserBySessionToken } from "@/lib/auth/service";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session-cookie";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const user = await getUserBySessionToken(token);

  if (!user) {
    return NextResponse.json({ authenticated: false });
  }

  return NextResponse.json({
    authenticated: true,
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName ?? user.email.split("@")[0] ?? "Học viên",
      goals: user.goals,
      level: user.level,
      dailyGoalMinutes: user.dailyGoalMinutes ?? 20,
      showFurigana: user.showFurigana ?? true,
      emailReminders: user.emailReminders ?? false,
      role: user.role ?? "learner",
      onboardingCompleted: user.onboardingCompleted,
    },
  });
}
