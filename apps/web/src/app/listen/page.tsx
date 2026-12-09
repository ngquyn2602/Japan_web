import { AppShell } from "@/components/AppShell";
import { ListenHub } from "@/components/ListenHub";
import { normalizeTargetLevel } from "@/data/curriculum/overview";
import { LISTENING_TRACKS } from "@/data/listeningData";
import { getServerUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export default async function ListenPage() {
  const user = await getServerUser();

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
      <ListenHub
        tracks={LISTENING_TRACKS}
        initialLevel={user ? normalizeTargetLevel(user.level) : "ALL"}
        isAuthenticated={Boolean(user)}
        initialShowFurigana={user?.showFurigana ?? true}
      />
    </AppShell>
  );
}
