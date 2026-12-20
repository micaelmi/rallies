import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import { TournamentDetailClient } from "@/components/tournaments/tournament-detail-client";
import type { StandaloneTournamentDetailView } from "@/components/tournaments/tournament-types";
import { PageFrame } from "@/components/shared/page-frame";
import { getApiBaseUrl } from "@/lib/api/config";
import { buildLocaleAlternates, getOgLocale, SITE_NAME } from "@/lib/seo";

export const dynamic = "force-dynamic";

type StandaloneTournamentDetailPageProps = {
  params: Promise<{
    locale: string;
    id: string;
  }>;
};

export async function generateMetadata({
  params
}: StandaloneTournamentDetailPageProps): Promise<Metadata> {
  const { locale, id } = await params;
  const res = await fetch(
    `${getApiBaseUrl()}/tournaments/${encodeURIComponent(id)}`,
    {
      headers: { "x-locale": locale },
      cache: "no-store"
    }
  ).catch(() => null);

  if (!res?.ok) {
    return {
      title: "Tournament | Rallies"
    };
  }

  const tournament = (await res
    .json()
    .catch(() => null)) as StandaloneTournamentDetailView | null;
  if (!tournament) {
    return {
      title: "Tournament | Rallies"
    };
  }

  const categoriesSummary = tournament.categories.map((c) => c.name).join(", ");
  const description = [
    tournament.location,
    categoriesSummary ? `Categories: ${categoriesSummary}` : null
  ]
    .filter(Boolean)
    .join(" · ");

  const alternates = buildLocaleAlternates(locale, `/tournaments/${encodeURIComponent(tournament.id)}`);

  return {
    title: `${tournament.name} | ${SITE_NAME}`,
    description: description || "Table tennis tournament brackets and standings on Rallies.",
    alternates,
    openGraph: {
      title: `${tournament.name} | ${SITE_NAME}`,
      description:
        description || "Table tennis tournament brackets and standings on Rallies.",
      url: alternates.canonical as string,
      siteName: SITE_NAME,
      locale: getOgLocale(locale),
      type: "website"
    },
    twitter: {
      card: "summary_large_image",
      title: `${tournament.name} | ${SITE_NAME}`,
      description:
        description || "Table tennis tournament brackets and standings on Rallies."
    }
  };
}

export default async function StandaloneTournamentDetailPage({
  params
}: StandaloneTournamentDetailPageProps) {
  const { locale, id } = await params;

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

  const res = await fetch(
    `${getApiBaseUrl()}/tournaments/${encodeURIComponent(id)}`,
    {
      headers: {
        "x-locale": locale,
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      cache: "no-store"
    }
  ).catch(() => null);

  if (!res || res.status === 404 || !res.ok) {
    notFound();
  }

  const tournament = (await res
    .json()
    .catch(() => null)) as StandaloneTournamentDetailView | null;
  if (!tournament) {
    notFound();
  }

  return (
    <PageFrame className="py-10">
      <TournamentDetailClient initialTournament={tournament} />
    </PageFrame>
  );
}
