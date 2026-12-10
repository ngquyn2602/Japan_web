import { NextResponse, type NextRequest } from "next/server";

export const LEGACY_SESSION_COOKIE_NAME = "kotoba_session";
export const API_ACCESS_COOKIE_NAME = "kotoba_api_access";
export const API_REFRESH_COOKIE_NAME = "kotoba_api_session";

function decodeBase64Url(segment: string): string {
  const padded = segment.replace(/-/g, "+").replace(/_/g, "/");
  const mod = padded.length % 4;
  const base64 = mod === 0 ? padded : padded + "=".repeat(4 - mod);
  return atob(base64);
}

export function isJwtExpiredOrMissing(
  token: string | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!token || !token.trim()) return true;
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) return true;
  try {
    const payload = JSON.parse(decodeBase64Url(parts[1])) as { exp?: unknown };
    if (typeof payload.exp !== "number") return true;
    // Refresh proactively 5 seconds before expiry to avoid mid-render 401s.
    return payload.exp * 1000 <= nowMs + 5_000;
  } catch {
    return true;
  }
}

export function extractSetCookieHeaders(headers: Headers): string[] {
  const typedHeaders = headers as Headers & { getSetCookie?: () => string[] };
  if (typeof typedHeaders.getSetCookie === "function") {
    const list = typedHeaders.getSetCookie();
    if (list.length > 0) return list;
  }
  const single = headers.get("set-cookie");
  if (!single) return [];
  // Split combined Set-Cookie headers cleanly without breaking Expires=Day, DD-Mon-YYYY dates.
  return single.split(/,(?=[^;,=\s]+=[^;,]*)/);
}

export function parseCookiePairsFromSetCookie(setCookies: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of setCookies) {
    const firstPart = raw.split(";")[0]?.trim();
    if (!firstPart) continue;
    const eqIdx = firstPart.indexOf("=");
    if (eqIdx <= 0) continue;
    const name = firstPart.slice(0, eqIdx).trim();
    const val = firstPart.slice(eqIdx + 1).trim();
    if (name && val) {
      out[name] = val;
    }
  }
  return out;
}

export function buildMergedCookieHeader(
  existingHeader: string,
  updates: Record<string, string | null>,
): string {
  const map = new Map<string, string>();
  for (const part of existingHeader.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    map.set(trimmed.slice(0, eq).trim(), trimmed.slice(eq + 1).trim());
  }
  for (const [key, value] of Object.entries(updates)) {
    if (value === null) {
      map.delete(key);
    } else {
      map.set(key, value);
    }
  }
  return Array.from(map.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

export function clearLegacyAndApiAuthCookies(response: NextResponse): void {
  const secure = process.env.COOKIE_SECURE?.trim().toLowerCase() === "true";
  for (const name of [
    API_ACCESS_COOKIE_NAME,
    API_REFRESH_COOKIE_NAME,
    LEGACY_SESSION_COOKIE_NAME,
  ]) {
    response.cookies.set(name, "", {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }
}

export interface RunAuthProxyOptions {
  apiInternalUrl?: string;
  fetchImpl?: typeof fetch;
  nowMs?: number;
}

/**
 * Refresh expired access tokens inside Next.js proxy (never inside Server Components)
 * and forward updated cookies to both the browser and downstream Server Components.
 */
export async function runAuthProxy(
  request: NextRequest,
  options: RunAuthProxyOptions = {},
): Promise<NextResponse> {
  const accessToken = request.cookies.get(API_ACCESS_COOKIE_NAME)?.value;
  const refreshToken = request.cookies.get(API_REFRESH_COOKIE_NAME)?.value;
  const hasLegacyCookie = Boolean(request.cookies.get(LEGACY_SESSION_COOKIE_NAME)?.value);

  const needsRefresh =
    Boolean(refreshToken) &&
    isJwtExpiredOrMissing(accessToken, options.nowMs);

  if (!needsRefresh) {
    const res = NextResponse.next();
    if (hasLegacyCookie && !accessToken && !refreshToken) {
      res.cookies.delete(LEGACY_SESSION_COOKIE_NAME);
    }
    return res;
  }

  const apiBase = (
    options.apiInternalUrl ||
    process.env.API_INTERNAL_URL?.trim() ||
    process.env.API_URL?.trim() ||
    "http://127.0.0.1:8000"
  ).replace(/\/$/, "");
  const fetchFn = options.fetchImpl ?? globalThis.fetch.bind(globalThis);

  try {
    const headers = new Headers({
      "X-Kotoba-Client": "web-ssr",
      Cookie: `${API_REFRESH_COOKIE_NAME}=${refreshToken}`,
    });
    const forwardedFor = request.headers.get("x-forwarded-for");
    if (forwardedFor) {
      headers.set("X-Forwarded-For", forwardedFor);
    }

    const refreshRes = await fetchFn(`${apiBase}/api/v1/auth/refresh`, {
      method: "POST",
      headers,
      cache: "no-store",
    });

    if (refreshRes.status === 401) {
      const nextHeaders = new Headers(request.headers);
      nextHeaders.set(
        "cookie",
        buildMergedCookieHeader(request.headers.get("cookie") ?? "", {
          [API_ACCESS_COOKIE_NAME]: null,
          [API_REFRESH_COOKIE_NAME]: null,
          [LEGACY_SESSION_COOKIE_NAME]: null,
        }),
      );
      const res = NextResponse.next({ request: { headers: nextHeaders } });
      clearLegacyAndApiAuthCookies(res);
      return res;
    }

    if (!refreshRes.ok) {
      return NextResponse.next();
    }

    const setCookies = extractSetCookieHeaders(refreshRes.headers);
    const parsedPairs = parseCookiePairsFromSetCookie(setCookies);

    // Fallback: if upstream JSON returned accessToken even if mock headers lacked it
    const clonedBody = (await refreshRes
      .clone()
      .json()
      .catch(() => null)) as { data?: { accessToken?: string } } | null;
    if (!parsedPairs[API_ACCESS_COOKIE_NAME] && clonedBody?.data?.accessToken) {
      parsedPairs[API_ACCESS_COOKIE_NAME] = clonedBody.data.accessToken;
    }

    const nextHeaders = new Headers(request.headers);
    nextHeaders.set(
      "cookie",
      buildMergedCookieHeader(request.headers.get("cookie") ?? "", {
        ...(parsedPairs[API_ACCESS_COOKIE_NAME]
          ? { [API_ACCESS_COOKIE_NAME]: parsedPairs[API_ACCESS_COOKIE_NAME] }
          : {}),
        ...(parsedPairs[API_REFRESH_COOKIE_NAME]
          ? { [API_REFRESH_COOKIE_NAME]: parsedPairs[API_REFRESH_COOKIE_NAME] }
          : {}),
        [LEGACY_SESSION_COOKIE_NAME]: null,
      }),
    );

    const res = NextResponse.next({ request: { headers: nextHeaders } });
    for (const sc of setCookies) {
      res.headers.append("set-cookie", sc);
    }
    if (hasLegacyCookie) {
      res.cookies.delete(LEGACY_SESSION_COOKIE_NAME);
    }
    return res;
  } catch {
    return NextResponse.next();
  }
}
