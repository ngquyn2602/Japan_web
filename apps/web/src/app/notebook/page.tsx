import {
  createServerApiClient,
  type SrsQueueDto,
  type VocabEntryDto,
} from "@jpan/api-client";
import { AppShell } from "@/components/AppShell";
import { NotebookStudio } from "@/components/NotebookStudio";
import { getApiCookieHeaderFromStore, getServerUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export default async function NotebookPage() {
  const user = await getServerUser();
  let initialEntries: VocabEntryDto[] = [];
  let initialQueue: SrsQueueDto | null = null;

  if (user) {
    const cookieHeader = await getApiCookieHeaderFromStore();
    const api = createServerApiClient({ cookieHeader });
    const [vocabRes, queueRes] = await Promise.all([
      api.GET("/api/v1/vocab"),
      api.GET("/api/v1/srs/queue"),
    ]);
    if (vocabRes.response.ok && vocabRes.data?.ok && vocabRes.data.data) {
      initialEntries = vocabRes.data.data;
    }
    if (queueRes.response.ok && queueRes.data?.ok && queueRes.data.data) {
      initialQueue = queueRes.data.data;
    }
  }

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
        initialEntries={initialEntries}
        initialQueue={initialQueue}
      />
    </AppShell>
  );
}
