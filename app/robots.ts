import type { MetadataRoute } from "next";

// Ease is a private planner, so only the public homepage may be crawled.
// The data itself is behind Google sign-in and never appears in HTML.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: "https://ease2026.vercel.app/sitemap.xml",
  };
}
