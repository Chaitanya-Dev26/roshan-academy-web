import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

/** Public pages only. BETTER_AUTH_URL is the site's own address (e.g. https://roshanacademy.in in production). */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = env.BETTER_AUTH_URL;
  return [
    { url: base, changeFrequency: "weekly", priority: 1 },
    ...["/signup", "/contact", "/terms", "/privacy", "/refunds"].map((p) => ({ url: `${base}${p}`, changeFrequency: "monthly" as const, priority: 0.5 })),
  ];
}
