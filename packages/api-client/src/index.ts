import createClient from "openapi-fetch";
import type { components, paths } from "../generated/schema";

export type { components, paths };
export type UserPublicDto = components["schemas"]["UserPublic"];
export type AuthSessionDto = components["schemas"]["AuthSessionPayload"];
export type VocabEntryDto = components["schemas"]["VocabEntryPayload"];
export type SrsQueueDto = components["schemas"]["SrsQueuePayload"];
export type SrsLimitsDto = components["schemas"]["SrsLimitsPayload"];
export type ReviewBatchResultDto = components["schemas"]["ReviewBatchResultPayload"];
export type VocabImportResultDto = components["schemas"]["VocabImportResultPayload"];
export type StreakSummaryDto = components["schemas"]["StreakSummaryPayload"];

export interface MappedUserPublic extends Omit<UserPublicDto, "createdAt" | "updatedAt"> {
  createdAt: Date | null;
  updatedAt: Date | null;
  createdAtMs: number | null;
  updatedAtMs: number | null;
}

export function parseIsoDate(iso: string | Date | null | undefined): Date | null {
  if (!iso) return null;
  if (iso instanceof Date) {
    return Number.isNaN(iso.getTime()) ? null : iso;
  }
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function parseIsoTimestampMs(iso: string | Date | null | undefined): number | null {
  const dt = parseIsoDate(iso);
  return dt ? dt.getTime() : null;
}

export function mapUserPublicTimestamps(user: UserPublicDto): MappedUserPublic {
  const createdAt = parseIsoDate(user.createdAt);
  const updatedAt = parseIsoDate(user.updatedAt);
  return {
    ...user,
    createdAt,
    updatedAt,
    createdAtMs: createdAt ? createdAt.getTime() : null,
    updatedAtMs: updatedAt ? updatedAt.getTime() : null,
  };
}

export function extractApiErrorMessage(
  error: unknown,
  fallback = "Có lỗi xảy ra khi kết nối máy chủ. Vui lòng thử lại.",
): string {
  if (!error || typeof error !== "object") return fallback;
  const obj = error as Record<string, unknown>;
  if (obj.error && typeof obj.error === "object") {
    const msg = (obj.error as Record<string, unknown>).message;
    if (typeof msg === "string" && msg.trim()) return msg;
  }
  if (typeof obj.message === "string" && obj.message.trim()) {
    return obj.message;
  }
  if (Array.isArray(obj.detail) && obj.detail.length > 0) {
    const first = obj.detail[0] as Record<string, unknown> | undefined;
    if (first && typeof first.msg === "string" && first.msg.trim()) {
      return first.msg.replace(/^Value error,\s*/i, "");
    }
  }
  if (typeof obj.detail === "string" && obj.detail.trim()) {
    return obj.detail;
  }
  return fallback;
}

export interface ApiClientOptions {
  baseUrl: string;
  clientHeader?: "web" | "web-ssr";
  cookieHeader?: string;
  forwardedFor?: string;
  getAccessToken?: () => string | null | Promise<string | null>;
  fetchImpl?: typeof fetch;
}

export function createApiClient({
  baseUrl,
  clientHeader = "web",
  cookieHeader,
  forwardedFor,
  getAccessToken,
  fetchImpl,
}: ApiClientOptions) {
  const client = createClient<paths>({
    baseUrl,
    ...(fetchImpl ? { fetch: fetchImpl } : {}),
  });

  client.use({
    async onRequest({ request }) {
      request.headers.set("X-Kotoba-Client", clientHeader);
      if (cookieHeader) {
        request.headers.set("Cookie", cookieHeader);
      }
      if (forwardedFor) {
        request.headers.set("X-Forwarded-For", forwardedFor);
      }
      if (getAccessToken) {
        const token = await getAccessToken();
        if (token) request.headers.set("Authorization", `Bearer ${token}`);
      }
      return request;
    },
  });

  return client;
}

const SKIP_AUTO_REFRESH_PATHS = [
  "/backend-api/auth/refresh",
  "/backend-api/auth/send-otp",
  "/backend-api/auth/verify-otp",
  "/backend-api/auth/logout",
];

export interface BrowserApiClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  onUnauthorized?: () => void;
}

/**
 * Browser-side typed client talking to same-origin Next rewrite `/backend-api/*`
 * (keeping httpOnly SameSite=Lax cookies strictly first-party and auto-refreshing on 401).
 */
export function createBrowserApiClient(options: BrowserApiClientOptions = {}) {
  const baseFetch = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  const origin =
    options.baseUrl ??
    (typeof window !== "undefined" ? window.location.origin : "http://localhost:3001");

  const wrappedFetch: typeof fetch = async (input, init) => {
    const req = input instanceof Request ? input : new Request(input, init);
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/v1/")) {
      url.pathname = `/backend-api/${url.pathname.slice("/api/v1/".length)}`;
    }
    const headers = new Headers(req.headers);
    if (!headers.has("X-Kotoba-Client")) {
      headers.set("X-Kotoba-Client", "web");
    }

    const bodyBytes =
      req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer();
    const requestBody = bodyBytes && bodyBytes.byteLength > 0 ? bodyBytes : undefined;

    const buildProxiedRequest = () =>
      new Request(url.toString(), {
        method: req.method,
        headers,
        body: requestBody,
        credentials: "include",
      });

    const res = await baseFetch(buildProxiedRequest());
    if (
      res.status === 401 &&
      !SKIP_AUTO_REFRESH_PATHS.some((p) => url.pathname.startsWith(p))
    ) {
      const refreshUrl = new URL("/backend-api/auth/refresh", origin).toString();
      const refreshRes = await baseFetch(refreshUrl, {
        method: "POST",
        headers: { "X-Kotoba-Client": "web" },
        credentials: "include",
      });
      if (refreshRes.ok) {
        return baseFetch(buildProxiedRequest());
      }
      options.onUnauthorized?.();
    }

    return res;
  };

  return createApiClient({
    baseUrl: origin,
    clientHeader: "web",
    fetchImpl: wrappedFetch,
  });
}

export interface ServerApiClientOptions {
  baseUrl?: string;
  cookieHeader?: string;
  forwardedFor?: string;
  fetchImpl?: typeof fetch;
}

/**
 * Server Component / Proxy typed client calling FastAPI directly via API_INTERNAL_URL
 * with X-Kotoba-Client: web-ssr and forwarded cookies.
 */
export function createServerApiClient(options: ServerApiClientOptions = {}) {
  const internalUrl = (
    options.baseUrl ||
    process.env.API_INTERNAL_URL?.trim() ||
    process.env.API_URL?.trim() ||
    "http://127.0.0.1:8000"
  ).replace(/\/$/, "");

  return createApiClient({
    baseUrl: internalUrl,
    clientHeader: "web-ssr",
    cookieHeader: options.cookieHeader,
    forwardedFor: options.forwardedFor,
    fetchImpl: options.fetchImpl,
  });
}

export type ApiClient = ReturnType<typeof createApiClient>;
