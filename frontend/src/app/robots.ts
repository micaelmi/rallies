import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/en",
          "/pt-BR",
          "/en/events",
          "/pt-BR/events",
          "/en/clubs",
          "/pt-BR/clubs",
          "/en/tournaments",
          "/pt-BR/tournaments",
          "/en/leagues",
          "/pt-BR/leagues",
          "/en/profiles",
          "/pt-BR/profiles",
          "/en/terms",
          "/pt-BR/terms",
          "/en/privacy",
          "/pt-BR/privacy"
        ],
        disallow: [
          "/api/",
          "/*/app",
          "/*/admin",
          "/*/wallet",
          "/*/notifications",
          "/*/profiles/me",
          "/*/profiles/setup",
          "/*/profiles/history",
          "/*/scoreboard/play/",
          "/*/events/create",
          "/*/clubs/create",
          "/*/events/*/manage"
        ]
      }
    ],
    sitemap: `${siteUrl}/sitemap.xml`
  };
}
