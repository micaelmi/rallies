import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import { LeagueDetailClient } from "@/components/leagues/league-detail-client";
import type {
  LeagueDetailView,
  StandingsResponseView
} from "@/components/leagues/league-types";
import { PageFrame } from "@/components/shared/page-frame";
import { getApiBaseUrl } from "@/lib/api/config";
import { buildLocaleAlternates, getOgLocale, SITE_NAME } from "@/lib/seo";

export const dynamic = "force-dynamic";

type LeagueDetailPageProps = {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
};

export async function generateMetadata({
  params
}: LeagueDetailPageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const res = await fetch(`${getApiBaseUrl()}/leagues/${encodeURIComponent(slug)}`, {
    headers: { "x-locale": locale },
    cache: "no-store"
  }).catch(() => null);

  if (!res?.ok) {
    return { title: `League | ${SITE_NAME}` };
  }

  const league = (await res.json().catch(() => null)) as LeagueDetailView | null;
  if (!league) {
    return { title: `League | ${SITE_NAME}` };
  }

  const seasonsCount = league.seasons.length;
  const description =
    league.description?.trim().slice(0, 160) ||
    `${league.name} — table tennis league standings, rankings, and ${seasonsCount} season(s) on ${SITE_NAME}.`;
  const alternates = buildLocaleAlternates(locale, `/leagues/${encodeURIComponent(league.slug)}`);

  return {
    title: `${league.name} | ${SITE_NAME}`,
    description,
    alternates,
    openGraph: {
      title: `${league.name} | ${SITE_NAME}`,
      description,
      url: alternates.canonical as string,
      siteName: SITE_NAME,
      locale: getOgLocale(locale),
      type: "website"
    },
    twitter: {
      card: "summary_large_image",
      title: `${league.name} | ${SITE_NAME}`,
      description
    }
  };
}

export default async function LeagueDetailPage({
  params
}: LeagueDetailPageProps) {
  const { locale, slug } = await params;

  let token: string | null = null;
  if (
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
    process.env.CLERK_SECRET_KEY
  ) {
    try {
      const session = await auth();
      token = await session.getToken();
    } catch {
      token = null;
    }
  }

  const headers: Record<string, string> = {
    "x-locale": locale,
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };

  const [leagueRes, standingsRes] = await Promise.all([
    fetch(`${getApiBaseUrl()}/leagues/${encodeURIComponent(slug)}`, {
      headers,
      cache: "no-store"
    }).catch(() => null),
    fetch(`${getApiBaseUrl()}/leagues/${encodeURIComponent(slug)}/standings`, {
      headers,
      cache: "no-store"
    }).catch(() => null)
  ]);

  if (!leagueRes || leagueRes.status === 404 || !leagueRes.ok) {
    notFound();
  }

  const league = (await leagueRes
    .json()
    .catch(() => null)) as LeagueDetailView | null;
  if (!league) {
    notFound();
  }

  const fallbackStandings: StandingsResponseView = {
    leagueId: league.id,
    leagueSlug: league.slug,
    seasonId: league.seasons[0]?.id ?? null,
    seasonName: league.seasons[0]?.name ?? null,
    category: league.seasons[0]?.categories[0] ?? null,
    viewMode: "SEASON",
    tournamentId: null,
    entryStatus: null,
    stages: [],
    podium: [],
    rows: []
  };

  const standings = standingsRes?.ok
    ? ((await standingsRes
        .json()
        .catch(() => fallbackStandings)) as StandingsResponseView)
    : fallbackStandings;

  return (
    <PageFrame className="py-10">
      <LeagueDetailClient initialLeague={league} initialStandings={standings} />
    </PageFrame>
  );
}
