import type { MetadataRoute } from "next";
import { getApiBaseUrl } from "@/lib/api/config";
import { getSiteUrl } from "@/lib/seo";

const LOCALES = ["en", "pt-BR"] as const;

const STATIC_PATHS = [
  { path: "", priority: 1.0, changeFrequency: "weekly" as const },
  { path: "/events", priority: 0.9, changeFrequency: "daily" as const },
  { path: "/clubs", priority: 0.9, changeFrequency: "daily" as const },
  { path: "/tournaments", priority: 0.85, changeFrequency: "daily" as const },
  { path: "/leagues", priority: 0.85, changeFrequency: "daily" as const },
  { path: "/profiles", priority: 0.75, changeFrequency: "weekly" as const },
  { path: "/terms", priority: 0.3, changeFrequency: "yearly" as const },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly" as const }
];

async function fetchPublicItems<T>(endpoint: string): Promise<T[]> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${getApiBaseUrl()}${endpoint}`, {
      signal: controller.signal,
      next: { revalidate: 300 }
    });
    clearTimeout(timeout);
    if (!res.ok) return [];
    const data = (await res.json().catch(() => null)) as { items?: T[] } | null;
    return Array.isArray(data?.items) ? data.items : [];
  } catch {
    return [];
  }
}

function buildLocalizedEntries(
  path: string,
  priority: number,
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"],
  lastModified: Date
): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const alternates = {
    languages: {
      en: `${siteUrl}/en${path}`,
      "pt-BR": `${siteUrl}/pt-BR${path}`,
      "x-default": `${siteUrl}/en${path}`
    }
  };

  return LOCALES.map((locale) => ({
    url: `${siteUrl}/${locale}${path}`,
    lastModified,
    changeFrequency,
    priority,
    alternates
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];

  for (const item of STATIC_PATHS) {
    entries.push(
      ...buildLocalizedEntries(item.path, item.priority, item.changeFrequency, now)
    );
  }

  const [events, clubs, tournaments, leagues] = await Promise.all([
    fetchPublicItems<{ id: string; updatedAt?: string }>("/events?page=1&limit=50"),
    fetchPublicItems<{ slug: string; updatedAt?: string }>("/clubs?page=1&limit=50"),
    fetchPublicItems<{ id: string; updatedAt?: string }>("/tournaments?limit=50"),
    fetchPublicItems<{ slug: string; updatedAt?: string }>("/leagues")
  ]);

  for (const ev of events) {
    if (!ev.id) continue;
    entries.push(
      ...buildLocalizedEntries(
        `/events/${encodeURIComponent(ev.id)}`,
        0.7,
        "weekly",
        ev.updatedAt ? new Date(ev.updatedAt) : now
      )
    );
  }

  for (const club of clubs) {
    if (!club.slug) continue;
    entries.push(
      ...buildLocalizedEntries(
        `/clubs/${encodeURIComponent(club.slug)}`,
        0.7,
        "weekly",
        club.updatedAt ? new Date(club.updatedAt) : now
      )
    );
  }

  for (const t of tournaments) {
    if (!t.id) continue;
    entries.push(
      ...buildLocalizedEntries(
        `/tournaments/${encodeURIComponent(t.id)}`,
        0.7,
        "weekly",
        t.updatedAt ? new Date(t.updatedAt) : now
      )
    );
  }

  for (const league of leagues) {
    if (!league.slug) continue;
    entries.push(
      ...buildLocalizedEntries(
        `/leagues/${encodeURIComponent(league.slug)}`,
        0.7,
        "weekly",
        league.updatedAt ? new Date(league.updatedAt) : now
      )
    );
  }

  return entries;
}
