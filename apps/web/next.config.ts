import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  typedRoutes: true,
  transpilePackages: ["@jpan/api-client"],
  // Fonts stay on the system stack: next/font/google fetches at build time, and
  // a build that needs the network to render text is a build that fails offline.
  experimental: {
    optimizePackageImports: ["@tanstack/react-query"],
  },
  async rewrites() {
    const apiInternal = (
      process.env.API_INTERNAL_URL?.trim() ||
      process.env.API_URL?.trim() ||
      "http://127.0.0.1:8000"
    ).replace(/\/$/, "");
    return [
      {
        source: "/backend-api/:path*",
        destination: `${apiInternal}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
