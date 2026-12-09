import { redirect } from "next/navigation";
import type { Route } from "next";
import { AppShell } from "@/components/AppShell";
import { ProgressView } from "@/components/ProgressView";
import { getServerUser } from "@/lib/auth/server";
import { getUserProgress, summarizeUserProgress } from "@/lib/data/app-store";

export const dynamic = "force-dynamic";

export default async function ProgressPage() {
  const user = await getServerUser();
  if (!user) {
    redirect("/login?next=/progress" as Route);
  }
  if (!user.onboardingCompleted) {
    redirect("/login?step=survey&next=/progress" as Route);
  }

  const dailyGoalMinutes = user.dailyGoalMinutes ?? 20;
  const progress = await getUserProgress(user.id);
  const summary = summarizeUserProgress(progress, dailyGoalMinutes);

  return (
    <AppShell
      user={{
        email: user.email,
        displayName: user.displayName,
        level: user.level,
        role: user.role,
        goals: user.goals,
      }}
    >
      <ProgressView
        dailyGoalMinutes={dailyGoalMinutes}
        summary={summary}
        wrongBank={progress.wrongBank}
        recentLogs={progress.activityLogs.slice(-15).reverse()}
      />
    </AppShell>
  );
}
