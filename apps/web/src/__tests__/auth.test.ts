import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  API_ACCESS_COOKIE_NAME,
  API_REFRESH_COOKIE_NAME,
  isJwtExpiredOrMissing,
  LEGACY_SESSION_COOKIE_NAME,
  runAuthProxy,
} from "../lib/auth/proxy-refresh";
import {
  logoutViaApi,
  sendOtpViaApi,
  verifyOtpViaApi,
} from "../lib/auth/browser-client";
import { assertWebProductionSecurity } from "../lib/env/security";

function makeUnsignedJwt(expSeconds: number): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ sub: "user-1", sid: "sess-1", exp: expSeconds }),
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

const mockCookieValues = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = mockCookieValues.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
    getAll: () =>
      Array.from(mockCookieValues.entries()).map(([name, value]) => ({ name, value })),
  }),
}));

describe("Kotoba v2 web auth proxy, refresh handler, and @jpan/api-client wrappers", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    mockCookieValues.clear();
  });

  it("detects missing, malformed, and expired JWT access tokens", () => {
    const nowMs = Date.UTC(2026, 11, 10, 10, 0, 0);
    const nowSec = Math.floor(nowMs / 1000);
    expect(isJwtExpiredOrMissing(undefined, nowMs)).toBe(true);
    expect(isJwtExpiredOrMissing("not-a-jwt", nowMs)).toBe(true);
    expect(isJwtExpiredOrMissing(makeUnsignedJwt(nowSec - 60), nowMs)).toBe(true);
    expect(isJwtExpiredOrMissing(makeUnsignedJwt(nowSec + 2), nowMs)).toBe(true);
    expect(isJwtExpiredOrMissing(makeUnsignedJwt(nowSec + 300), nowMs)).toBe(false);
  });

  it("refreshes expired access token + valid refresh token in proxy.ts and forwards rotated cookies", async () => {
    const nowMs = Date.UTC(2026, 11, 10, 10, 0, 0);
    const expiredAccess = makeUnsignedJwt(Math.floor(nowMs / 1000) - 60);
    const newAccess = makeUnsignedJwt(Math.floor(nowMs / 1000) + 900);

    const request = new NextRequest("http://localhost:3001/home", {
      headers: {
        cookie: `${API_ACCESS_COOKIE_NAME}=${expiredAccess}; ${API_REFRESH_COOKIE_NAME}=refresh-old; ${LEGACY_SESSION_COOKIE_NAME}=legacy-abc`,
        "x-forwarded-for": "203.0.113.9",
      },
    });

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe("http://127.0.0.1:8000/api/v1/auth/refresh");
      expect(init?.method).toBe("POST");
      const reqHeaders = new Headers(init?.headers);
      expect(reqHeaders.get("X-Kotoba-Client")).toBe("web-ssr");
      expect(reqHeaders.get("Cookie")).toBe(`${API_REFRESH_COOKIE_NAME}=refresh-old`);
      expect(reqHeaders.get("X-Forwarded-For")).toBe("203.0.113.9");

      const resHeaders = new Headers();
      resHeaders.append(
        "set-cookie",
        `${API_ACCESS_COOKIE_NAME}=${newAccess}; Path=/; HttpOnly; SameSite=Lax`,
      );
      resHeaders.append(
        "set-cookie",
        `${API_REFRESH_COOKIE_NAME}=refresh-rotated; Path=/; HttpOnly; SameSite=Lax`,
      );
      return new Response(
        JSON.stringify({ ok: true, data: { accessToken: newAccess } }),
        { status: 200, headers: resHeaders },
      );
    });

    const response = await runAuthProxy(request, {
      apiInternalUrl: "http://127.0.0.1:8000",
      fetchImpl: fetchMock as unknown as typeof fetch,
      nowMs,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const rawSetCookies = response.headers.getSetCookie?.() ?? [];
    const combinedSetCookies = rawSetCookies.join("\n");
    expect(combinedSetCookies).toContain(`${API_ACCESS_COOKIE_NAME}=${newAccess}`);
    expect(combinedSetCookies).toContain(`${API_REFRESH_COOKIE_NAME}=refresh-rotated`);
    expect(combinedSetCookies).toContain(`${LEGACY_SESSION_COOKIE_NAME}=`);

    // Forwarded request cookie override visible to downstream Server Components
    const forwardedCookie = response.headers.get("x-middleware-request-cookie") ?? "";
    expect(forwardedCookie).toContain(`${API_ACCESS_COOKIE_NAME}=${newAccess}`);
    expect(forwardedCookie).toContain(`${API_REFRESH_COOKIE_NAME}=refresh-rotated`);
    expect(forwardedCookie).not.toContain(LEGACY_SESSION_COOKIE_NAME);
  });

  it("clears API auth cookies and legacy kotoba_session cookie gracefully on 401 refresh rejection", async () => {
    const nowMs = Date.UTC(2026, 11, 10, 10, 0, 0);
    const expiredAccess = makeUnsignedJwt(Math.floor(nowMs / 1000) - 60);

    const request = new NextRequest("http://localhost:3001/home", {
      headers: {
        cookie: `${API_ACCESS_COOKIE_NAME}=${expiredAccess}; ${API_REFRESH_COOKIE_NAME}=revoked; ${LEGACY_SESSION_COOKIE_NAME}=legacy-old`,
      },
    });

    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ ok: false }), {
          status: 401,
          headers: { "content-type": "application/json" },
        }),
    );

    const response = await runAuthProxy(request, {
      apiInternalUrl: "http://127.0.0.1:8000",
      fetchImpl: fetchMock as unknown as typeof fetch,
      nowMs,
    });

    const combined = (response.headers.getSetCookie?.() ?? []).join("\n");
    expect(combined).toContain(`${API_ACCESS_COOKIE_NAME}=;`);
    expect(combined).toContain(`${API_REFRESH_COOKIE_NAME}=;`);
    expect(combined).toContain(`${LEGACY_SESSION_COOKIE_NAME}=;`);
    const forwardedCookie = response.headers.get("x-middleware-request-cookie") ?? "";
    expect(forwardedCookie).not.toContain(API_ACCESS_COOKIE_NAME);
    expect(forwardedCookie).not.toContain(API_REFRESH_COOKIE_NAME);
    expect(forwardedCookie).not.toContain(LEGACY_SESSION_COOKIE_NAME);
  });

  it("drops orphan legacy kotoba_session cookie without calling upstream API", async () => {
    const fetchMock = vi.fn();
    const request = new NextRequest("http://localhost:3001/", {
      headers: { cookie: `${LEGACY_SESSION_COOKIE_NAME}=stale-json-session` },
    });

    const response = await runAuthProxy(request, {
      apiInternalUrl: "http://127.0.0.1:8000",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    const combined = (response.headers.getSetCookie?.() ?? []).join("\n");
    expect(combined).toContain(`${LEGACY_SESSION_COOKIE_NAME}=`);
  });

  it("clears legacy + API cookies in /api/auth/refresh Route Handler when refresh cookie is missing or 401", async () => {
    const { POST } = await import("../app/api/auth/refresh/route");
    mockCookieValues.set(LEGACY_SESSION_COOKIE_NAME, "legacy-stale");

    const missingRes = await POST(new Request("http://localhost:3001/api/auth/refresh", { method: "POST" }));
    expect(missingRes.status).toBe(401);
    const missingCookies = (missingRes.headers.getSetCookie?.() ?? []).join("\n");
    expect(missingCookies).toContain(`${LEGACY_SESSION_COOKIE_NAME}=;`);
    expect(missingCookies).toContain(`${API_ACCESS_COOKIE_NAME}=;`);
    expect(missingCookies).toContain(`${API_REFRESH_COOKIE_NAME}=;`);

    mockCookieValues.set(API_REFRESH_COOKIE_NAME, "revoked-refresh");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false }), {
          status: 401,
          headers: { "content-type": "application/json" },
        }),
      );

    const rejectedRes = await POST(
      new Request("http://localhost:3001/api/auth/refresh", {
        method: "POST",
        headers: { "x-forwarded-for": "198.51.100.2" },
      }),
    );
    expect(rejectedRes.status).toBe(401);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const rejectedCookies = (rejectedRes.headers.getSetCookie?.() ?? []).join("\n");
    expect(rejectedCookies).toContain(`${LEGACY_SESSION_COOKIE_NAME}=;`);
    expect(rejectedCookies).toContain(`${API_REFRESH_COOKIE_NAME}=;`);
  });

  it("calls FastAPI auth endpoints via /backend-api proxy with X-Kotoba-Client: web", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: false,
            error: {
              code: "RATE_LIMITED",
              message: "Vui lòng đợi 30 giây trước khi gửi lại.",
              details: { retryAfterSeconds: 30 },
            },
          }),
          { status: 429, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            data: {
              isNew: true,
              accessToken: "acc",
              user: {
                id: "u1",
                email: "hocvien@kotoba.vn",
                displayName: null,
                role: "learner",
                onboardingCompleted: false,
                createdAt: "2026-12-10T00:00:00Z",
                updatedAt: "2026-12-10T00:00:00Z",
              },
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, data: { revoked: true } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );

    const rateLimited = await sendOtpViaApi("hocvien@kotoba.vn");
    expect(rateLimited.ok).toBe(false);
    expect(rateLimited.retryAfterSeconds).toBe(30);
    expect(rateLimited.error).toContain("30 giây");

    const verified = await verifyOtpViaApi("hocvien@kotoba.vn", "123456");
    expect(verified).toEqual({ ok: true, isNew: true });

    const loggedOut = await logoutViaApi();
    expect(loggedOut).toBe(true);

    expect(fetchSpy).toHaveBeenCalledTimes(3);
    const req0 = fetchSpy.mock.calls[0]?.[0] as Request;
    const req1 = fetchSpy.mock.calls[1]?.[0] as Request;
    const req2 = fetchSpy.mock.calls[2]?.[0] as Request;
    expect(req0.url).toContain("/backend-api/auth/send-otp");
    expect(req0.headers.get("X-Kotoba-Client")).toBe("web");
    expect(req1.url).toContain("/backend-api/auth/verify-otp");
    expect(req2.url).toContain("/backend-api/auth/logout");
  });

  it("enforces production security guardrails (DEMO_OTP_CODE, COOKIE_SECURE, secrets)", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PHASE", "");
    vi.stubEnv("DEMO_OTP_CODE", "123456");
    vi.stubEnv("COOKIE_SECURE", "true");
    vi.stubEnv("JWT_SECRET", "prod-secret-value-at-least-32-characters-long");
    expect(() => assertWebProductionSecurity()).toThrow(/DEMO_OTP_CODE/);

    vi.stubEnv("DEMO_OTP_CODE", "");
    vi.stubEnv("COOKIE_SECURE", "false");
    expect(() => assertWebProductionSecurity()).toThrow(/COOKIE_SECURE/);

    vi.stubEnv("COOKIE_SECURE", "true");
    vi.stubEnv("JWT_SECRET", "change_me");
    expect(() => assertWebProductionSecurity()).toThrow(/AUTH_SECRET|JWT_SECRET/);

    vi.stubEnv("JWT_SECRET", "valid-production-secret-32-characters-minimum");
    expect(() => assertWebProductionSecurity()).not.toThrow();
  });
});
