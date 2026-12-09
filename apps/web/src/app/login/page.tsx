import { redirect } from "next/navigation";
import { KotobaLoginExperience } from "@/components/login/KotobaLoginExperience";
import { getServerUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

function sanitizeNextPath(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/home";
  }
  return value;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolved = await searchParams;
  const nextPath = sanitizeNextPath(resolved.next);
  const user = await getServerUser();

  if (user && user.onboardingCompleted) {
    redirect(nextPath as never);
  }

  return (
    <KotobaLoginExperience
      nextPath={nextPath}
      initialPhase={user && !user.onboardingCompleted ? "survey" : "email"}
      initialEmail={user?.email ?? ""}
    />
  );
}
