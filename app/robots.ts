import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

/** Search engines may index the public pages; the app, admin and API stay out. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/learn", "/progress", "/account", "/billing", "/checkout", "/admin", "/api/"],
    },
    sitemap: `${env.BETTER_AUTH_URL}/sitemap.xml`,
  };
}
