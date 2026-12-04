import type { MetadataRoute } from "next";

export const dynamic = "force-static";

const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

// Static list: the site is exported as plain files, so product pages are not enumerated at build time.
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/deals", "/search", "/multi-vendor", "/rewards", "/refer", "/privacy", "/terms"].map((path) => ({ url: `${site}${path}` }));
}
