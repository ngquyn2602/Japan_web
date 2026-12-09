import { AppShell } from "@/components/AppShell";
import { SpeakStudio } from "@/components/SpeakStudio";
import { normalizeTargetLevel } from "@/data/curriculum/overview";
import { getAiConfigStatus } from "@/lib/ai/client";
import { getServerUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export default async function SpeakPage() {
  const user = await getServerUser();
  const aiStatus = getAiConfigStatus();
  const prioritizesSpeaking = Boolean(
    user?.goals.some(
      (g) => g === "Đi làm tại Nhật" || g === "Luyện nói/giao tiếp",
    ),
  );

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
      <SpeakStudio
        isAuthenticated={Boolean(user)}
        prioritizesSpeaking={prioritizesSpeaking}
        initialLevel={normalizeTargetLevel(user?.level)}
        aiStatus={aiStatus}
      />
    </AppShell>
  );
}
