import { redirect } from "next/navigation";
import type { Route } from "next";
import { createServerApiClient, type components } from "@jpan/api-client";
import { AppShell } from "@/components/AppShell";
import { PonWardrobeClient } from "@/components/pon/PonWardrobeClient";
import { getApiCookieHeaderFromStore, getServerUser } from "@/lib/auth/server";

type PonStateDto = components["schemas"]["PonStatePayload"];

export const dynamic = "force-dynamic";

const FALLBACK_PON_STATE: PonStateDto = {
  streakCurrent: 0,
  streakLongest: 0,
  freezes: 0,
  checkedInToday: false,
  ponMood: "idle",
  dialog: {
    ja: "いっしょに勉強しよう！",
    vi: "Hôm nay cùng Pon học một chút tiếng Nhật nhé!",
  },
  unlockedCount: 0,
  totalCount: 0,
  items: [],
  equippedBySlot: { head: null, eyes: null, neck: null, ear: null },
};

export default async function PonWardrobePage() {
  const user = await getServerUser();
  if (!user) {
    redirect("/login?next=/pon" as Route);
  }
  if (!user.onboardingCompleted) {
    redirect("/login?step=survey&next=/pon" as Route);
  }

  let initialPon: PonStateDto = FALLBACK_PON_STATE;
  try {
    const cookieHeader = await getApiCookieHeaderFromStore();
    const client = createServerApiClient({ cookieHeader });
    const res = await client.GET("/api/v1/pon");
    if (res.response.ok && res.data?.ok) {
      initialPon = res.data.data;
    }
  } catch {
    // Graceful fallback when backend is momentarily unavailable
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
      <PonWardrobeClient initialPon={initialPon} />
    </AppShell>
  );
}
