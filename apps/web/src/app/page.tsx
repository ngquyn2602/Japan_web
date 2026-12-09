import { redirect } from "next/navigation";
import type { Route } from "next";
import { AppShell } from "@/components/AppShell";
import { PublicLanding } from "@/components/PublicLanding";
import { getServerUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export default async function RootPage() {
  const user = await getServerUser();

  if (user) {
    if (!user.onboardingCompleted) {
      redirect("/login?step=survey" as Route);
    }
    redirect("/home" as Route);
  }

  return (
    <AppShell user={null}>
      <PublicLanding />
    </AppShell>
  );
}
