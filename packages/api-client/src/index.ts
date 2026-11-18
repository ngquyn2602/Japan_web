import createClient from "openapi-fetch";

/**
 * Placeholder schema. M1 commits generated/schema.ts from the FastAPI OpenAPI
 * document and replaces this; until then the client is deliberately untyped
 * rather than hand-typed, because a hand-written copy of the contract is the
 * thing codegen exists to prevent.
 */
interface PendingSchema {
  paths: Record<string, never>;
}

export interface ApiClientOptions {
  baseUrl: string;
  /** Returns a live access token, or null for anonymous calls. */
  getAccessToken?: () => string | null | Promise<string | null>;
  fetchImpl?: typeof fetch;
}

export function createApiClient({ baseUrl, getAccessToken, fetchImpl }: ApiClientOptions) {
  const client = createClient<PendingSchema>({
    baseUrl,
    ...(fetchImpl ? { fetch: fetchImpl } : {}),
  });

  if (getAccessToken) {
    client.use({
      async onRequest({ request }) {
        const token = await getAccessToken();
        if (token) request.headers.set("Authorization", `Bearer ${token}`);
        return request;
      },
    });
  }

  return client;
}

export type ApiClient = ReturnType<typeof createApiClient>;
