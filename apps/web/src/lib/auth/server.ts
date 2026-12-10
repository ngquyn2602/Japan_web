import { cookies } from "next/headers";
import { createServerApiClient, mapUserPublicTimestamps } from "@jpan/api-client";
import {
  getTempProfilePrefs,
  normalizeSurveyGoals,
  normalizeSurveyLevel,
} from "./profile-temp";
import { API_ACCESS_COOKIE_NAME, API_REFRESH_COOKIE_NAME } from "./proxy-refresh";
import type { UserRecord } from "./types";

interface ApiProfilePayload {
  ok?: boolean;
  data?: {
    goals?: unknown;
    targetLevel?: unknown;
    dailyGoalMinutes?: unknown;
    showFurigana?: unknown;
    onboardingCompleted?: unknown;
  };
}

export async function getApiCookieHeaderFromStore(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore
    .getAll()
    .map((entry) => `${entry.name}=${entry.value}`)
    .join("; ");
}

export async function getServerUser(): Promise<UserRecord | null> {
  const cookieStore = await cookies();
  const hasAccess = Boolean(cookieStore.get(API_ACCESS_COOKIE_NAME)?.value);
  const hasRefresh = Boolean(cookieStore.get(API_REFRESH_COOKIE_NAME)?.value);
  if (!hasAccess && !hasRefresh) {
    return null;
  }

  const cookieHeader = cookieStore
    .getAll()
    .map((entry) => `${entry.name}=${entry.value}`)
    .join("; ");

  const client = createServerApiClient({ cookieHeader });
  try {
    const meRes = await client.GET("/api/v1/auth/me");
    if (!meRes.response.ok || !meRes.data?.ok || !meRes.data.data) {
      return null;
    }

    const mapped = mapUserPublicTimestamps(meRes.data.data);
    let profileData: ApiProfilePayload["data"] | undefined;
    try {
      const profRes = await client.GET("/api/v1/profile");
      if (profRes.response.ok) {
        const body = profRes.data as ApiProfilePayload | undefined;
        if (body?.ok && body.data) {
          profileData = body.data;
        }
      }
    } catch {
      // Non-fatal: fallback to auth/me base fields
    }

    const tempPrefs = getTempProfilePrefs(mapped.id);
    const goals = tempPrefs.goals ?? normalizeSurveyGoals(profileData?.goals);
    const level =
      tempPrefs.level !== undefined
        ? tempPrefs.level
        : normalizeSurveyLevel(profileData?.targetLevel);

    return {
      id: mapped.id,
      email: mapped.email,
      displayName: tempPrefs.displayName ?? mapped.displayName ?? undefined,
      goals,
      level,
      dailyGoalMinutes:
        tempPrefs.dailyGoalMinutes ??
        (typeof profileData?.dailyGoalMinutes === "number"
          ? profileData.dailyGoalMinutes
          : undefined),
      showFurigana:
        tempPrefs.showFurigana ??
        (typeof profileData?.showFurigana === "boolean"
          ? profileData.showFurigana
          : undefined),
      emailReminders: tempPrefs.emailReminders,
      role: mapped.role === "admin" ? "admin" : "learner",
      onboardingCompleted: Boolean(
        mapped.onboardingCompleted || profileData?.onboardingCompleted,
      ),
      createdAt: mapped.createdAtMs ?? Date.now(),
      updatedAt: mapped.updatedAtMs ?? Date.now(),
    };
  } catch {
    return null;
  }
}
