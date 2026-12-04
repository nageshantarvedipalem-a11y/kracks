import type { NextConfig } from "next";

// NEXT_OUTPUT=export builds plain static files (out/) for PHP/FTP hosting. There, Apache's .htaccess does
// what rewrites/redirects do here (see deploy/php/.htaccess).
const staticExport = process.env.NEXT_OUTPUT === "export";
const api = process.env.API_INTERNAL_URL || "http://127.0.0.1:4000";

const nextConfig: NextConfig = {
  devIndicators: { position: "bottom-left" },
  images: {
    unoptimized: staticExport,
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },
  ...(staticExport
    ? { output: "export" as const, trailingSlash: true }
    : {
        async rewrites() {
          return [{ source: "/api/v1/:path*", destination: `${api}/api/v1/:path*` }];
        },
        async redirects() {
          return [
            { source: "/vendor/login", destination: "/login?next=/seller", permanent: false },
            { source: "/vendor", destination: "/seller", permanent: false },
            { source: "/vendor/:path*", destination: "/seller/:path*", permanent: false },
          ];
        },
      }),
};

export default nextConfig;
