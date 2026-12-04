// apps/web/next.config.ts
var api = process.env.API_INTERNAL_URL || "http://127.0.0.1:4000";
var nextConfig = {
  devIndicators: { position: "bottom-left" },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }]
  },
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${api}/api/v1/:path*` }];
  },
  async redirects() {
    return [
      { source: "/vendor/login", destination: "/login?next=/seller", permanent: false },
      { source: "/vendor", destination: "/seller", permanent: false },
      { source: "/vendor/:path*", destination: "/seller/:path*", permanent: false }
    ];
  }
};
var next_config_default = nextConfig;
export {
  next_config_default as default
};
