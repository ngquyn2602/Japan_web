import { AppShell } from "@/components/AppShell";
import { NotebookStudio } from "@/components/NotebookStudio";
import { getServerUser } from "@/lib/auth/server";
import { getUserProgress } from "@/lib/data/app-store";

export const dynamic = "force-dynamic";

export default async function NotebookPage() {
  const user = await getServerUser();
  const progress = user ? await getUserProgress(user.id) : null;
  const initialNowMs = new Date().getTime();

  return (
    <AppShell
      user={
        user
          ? {
              email: user.email,
              displayName: user.displayName,
              level: user.level,
              role: user.role,
              goals: user.goals,
            }
          : null
      }
    >
      <NotebookStudio
        isAuthenticated={Boolean(user)}
        initialEntries={progress?.notebook ?? []}
        initialNowMs={initialNowMs}
      />
    </AppShell>
  );
}
