import { cookies } from "next/headers";
import { getUserBySessionToken } from "./service";
import { SESSION_COOKIE_NAME } from "./session-cookie";
import type { UserRecord } from "./types";

export async function getServerUser(): Promise<UserRecord | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return getUserBySessionToken(token);
}

export async function getSessionTokenFromCookies(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME)?.value;
}
