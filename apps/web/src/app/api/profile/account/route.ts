import { NextResponse } from "next/server";
import { createServerApiClient } from "@jpan/api-client";
import { clearTempProfilePrefs } from "@/lib/auth/profile-temp";
import { clearLegacyAndApiAuthCookies } from "@/lib/auth/proxy-refresh";
import { getApiCookieHeaderFromStore, getServerUser } from "@/lib/auth/server";
import { deleteUserProgress } from "@/lib/data/app-store";

export async function DELETE() {
  const user = await getServerUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn." },
      { status: 401 },
    );
  }

  const cookieHeader = await getApiCookieHeaderFromStore();
  try {
    const client = createServerApiClient({ cookieHeader });
    await client.POST("/api/v1/auth/logout");
  } catch {
    // Best-effort revoke before clearing local cookies
  }

  clearTempProfilePrefs(user.id);
  await deleteUserProgress(user.id);

  const response = NextResponse.json({ ok: true });
  clearLegacyAndApiAuthCookies(response);
  return response;
}
