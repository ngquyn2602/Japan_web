import type { NextRequest } from "next/server";
import { runAuthProxy } from "@/lib/auth/proxy-refresh";

/**
 * Next.js 16 Proxy convention (replaces deprecated middleware.ts).
 * Handles transparent access-token refresh before Server Component rendering.
 */
export async function proxy(request: NextRequest) {
  return runAuthProxy(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|pon/|images/|backend-api/).*)",
  ],
};
