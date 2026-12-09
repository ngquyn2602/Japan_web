import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { revokeSessionToken } from "@/lib/auth/service";
import { clearSessionCookie, SESSION_COOKIE_NAME } from "@/lib/auth/session-cookie";

export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  await revokeSessionToken(token);

  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
