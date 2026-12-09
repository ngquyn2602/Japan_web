import { redirect } from "next/navigation";
import type { Route } from "next";
import { AppShell } from "@/components/AppShell";
import { SettingsView } from "@/components/SettingsView";
import { getServerUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getServerUser();
  if (!user) {
    redirect("/login?next=/settings" as Route);
  }
  if (!user.onboardingCompleted) {
    redirect("/login?step=survey&next=/settings" as Route);
  }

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
      <SettingsView
        user={{
          email: user.email,
          displayName: user.displayName ?? user.email.split("@")[0] ?? "Học viên",
          level: user.level,
          goals: user.goals,
          dailyGoalMinutes: user.dailyGoalMinutes ?? 20,
          showFurigana: user.showFurigana ?? true,
          emailReminders: user.emailReminders ?? false,
        }}
      />
    </AppShell>
  );
}
