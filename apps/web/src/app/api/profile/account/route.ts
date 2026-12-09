import { NextResponse } from "next/server";
import { getSessionTokenFromCookies } from "@/lib/auth/server";
import { deleteUserAccount } from "@/lib/auth/service";
import { clearSessionCookie } from "@/lib/auth/session-cookie";
import { deleteUserProgress } from "@/lib/data/app-store";

export async function DELETE() {
  const token = await getSessionTokenFromCookies();
  const result = await deleteUserAccount(token);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status },
    );
  }

  await deleteUserProgress(result.userId);
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
