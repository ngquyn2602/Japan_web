import { describe, expect, it, vi } from "vitest";
import {
  createBrowserApiClient,
  createServerApiClient,
  extractApiErrorMessage,
  mapUserPublicTimestamps,
  parseIsoDate,
  parseIsoTimestampMs,
} from "@jpan/api-client";

describe("@jpan/api-client ISO mapper, headers, and auto-refresh", () => {
  it("parses ISO-8601 datetimes and handles null/invalid gracefully", () => {
    const iso = "2026-12-10T03:00:00+00:00";
    const parsed = parseIsoDate(iso);
    expect(parsed).toBeInstanceOf(Date);
    expect(parseIsoTimestampMs(iso)).toBe(Date.parse(iso));
    expect(parseIsoDate("not-a-date")).toBeNull();
    expect(parseIsoTimestampMs(undefined)).toBeNull();

    const mapped = mapUserPublicTimestamps({
      id: "u1",
      email: "learner@kotoba.vn",
      role: "learner",
      displayName: "Minh",
      onboardingCompleted: true,
      createdAt: iso,
      updatedAt: iso,
    });
    expect(mapped.createdAtMs).toBe(Date.parse(iso));
    expect(mapped.updatedAt).toBeInstanceOf(Date);
  });

  it("sets X-Kotoba-Client: web-ssr and forwards Cookie in server client", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          data: {
            id: "u1",
            email: "ssr@kotoba.vn",
            role: "learner",
            displayName: "SSR",
            onboardingCompleted: true,
            createdAt: "2026-12-10T03:00:00Z",
            updatedAt: "2026-12-10T03:00:00Z",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const ssr = createServerApiClient({
      baseUrl: "http://127.0.0.1:8000",
      cookieHeader: "kotoba_api_access=abc",
      forwardedFor: "203.0.113.10",
      fetchImpl: fetchMock,
    });
    const res = await ssr.GET("/api/v1/auth/me");
    expect(res.data?.data.email).toBe("ssr@kotoba.vn");

    const req = fetchMock.mock.calls[0]?.[0] as Request;
    expect(req.url).toBe("http://127.0.0.1:8000/api/v1/auth/me");
    expect(req.headers.get("X-Kotoba-Client")).toBe("web-ssr");
    expect(req.headers.get("Cookie")).toBe("kotoba_api_access=abc");
    expect(req.headers.get("X-Forwarded-For")).toBe("203.0.113.10");
  });

  it("rewrites /api/v1/ to /backend-api/, adds X-Kotoba-Client: web, and auto-refreshes once on 401", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false }), { status: 401 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, data: { accessToken: "new" } }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            data: {
              id: "u1",
              email: "me@kotoba.vn",
              role: "learner",
              displayName: "Me",
              onboardingCompleted: true,
              createdAt: "2026-12-10T03:00:00Z",
              updatedAt: "2026-12-10T03:00:00Z",
            },
          }),
          { status: 200 },
        ),
      );

    const browser = createBrowserApiClient({
      baseUrl: "http://localhost:3001",
      fetchImpl: fetchMock,
    });
    const res = await browser.GET("/api/v1/auth/me");
    expect(res.data?.data.email).toBe("me@kotoba.vn");
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const firstReq = fetchMock.mock.calls[0]?.[0] as Request;
    expect(firstReq.url).toBe("http://localhost:3001/backend-api/auth/me");
    expect(firstReq.headers.get("X-Kotoba-Client")).toBe("web");

    const refreshUrl = fetchMock.mock.calls[1]?.[0];
    expect(refreshUrl).toBe("http://localhost:3001/backend-api/auth/refresh");
  });

  it("extracts Vietnamese error messages from FastAPI envelopes and 422 Pydantic details", () => {
    expect(
      extractApiErrorMessage({ error: { message: "Mã OTP chưa đúng." } }),
    ).toBe("Mã OTP chưa đúng.");
    expect(
      extractApiErrorMessage({
        detail: [{ msg: "Value error, Email chưa đúng định dạng." }],
      }),
    ).toBe("Email chưa đúng định dạng.");
  });
});
