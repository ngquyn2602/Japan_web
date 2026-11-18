import type { NextConfig } from "next";

/**
 * The API lives on its own origin in development, so media and API traffic goes
 * through NEXT_PUBLIC_API_URL rather than a rewrite: a presigned MinIO PUT must
 * carry the browser's real Origin for CORS to be meaningful, and proxying it
 * through Next would hide that.
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  typedRoutes: true,
  // Fonts stay on the system stack: next/font/google fetches at build time, and
  // a build that needs the network to render text is a build that fails offline.
  experimental: {
    optimizePackageImports: ["@tanstack/react-query"],
  },
};

export default nextConfig;
