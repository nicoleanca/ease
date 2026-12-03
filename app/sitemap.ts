import type { MetadataRoute } from "next";

// Only the public homepage (the sign-in page) is listed. Everything else
// in Ease is behind Google sign-in and is never in a sitemap.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: "https://ease2026.vercel.app",
      lastModified: new Date(),
    },
  ];
}
