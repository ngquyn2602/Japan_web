import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  API_REFRESH_COOKIE_NAME,
  clearLegacyAndApiAuthCookies,
  extractSetCookieHeaders,
} from "@/lib/auth/proxy-refresh";

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(API_REFRESH_COOKIE_NAME)?.value;

  if (!refreshToken) {
    const res = NextResponse.json(
      { ok: false, error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." },
      { status: 401 },
    );
    clearLegacyAndApiAuthCookies(res);
    return res;
  }

  const apiBase = (
    process.env.API_INTERNAL_URL?.trim() ||
    process.env.API_URL?.trim() ||
    "http://127.0.0.1:8000"
  ).replace(/\/$/, "");

  const headers = new Headers({
    "X-Kotoba-Client": "web-ssr",
    Cookie: `${API_REFRESH_COOKIE_NAME}=${refreshToken}`,
  });
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) headers.set("X-Forwarded-For", forwardedFor);

  const upstream = await fetch(`${apiBase}/api/v1/auth/refresh`, {
    method: "POST",
    headers,
    cache: "no-store",
  });

  if (upstream.status === 401) {
    const res = NextResponse.json(
      { ok: false, error: "Phiên đăng nhập không hợp lệ hoặc đã thu hồi." },
      { status: 401 },
    );
    clearLegacyAndApiAuthCookies(res);
    return res;
  }

  const body = await upstream.json().catch(() => ({ ok: false }));
  const res = NextResponse.json(body, { status: upstream.status });
  for (const sc of extractSetCookieHeaders(upstream.headers)) {
    res.headers.append("set-cookie", sc);
  }
  return res;
}
