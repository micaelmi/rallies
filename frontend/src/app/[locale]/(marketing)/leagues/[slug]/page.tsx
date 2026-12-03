import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import { LeagueDetailClient } from "@/components/leagues/league-detail-client";
import type {
  LeagueDetailView,
  StandingsResponseView
} from "@/components/leagues/league-types";
import { PageFrame } from "@/components/shared/page-frame";
import { getApiBaseUrl } from "@/lib/api/config";

export const dynamic = "force-dynamic";

type LeagueDetailPageProps = {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
};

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
