import { Suspense } from "react";
import { TournamentsExplorerClient } from "@/components/tournaments/tournaments-explorer-client";
import type { StandaloneTournamentSummaryView } from "@/components/tournaments/tournament-types";
import { PageFrame } from "@/components/shared/page-frame";
import { PageCardsSkeleton } from "@/components/ui/skeleton";
import { getApiBaseUrl } from "@/lib/api/config";

export const dynamic = "force-dynamic";

type TournamentsPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export default async function TournamentsPage({ params }: TournamentsPageProps) {
  const { locale } = await params;

  let initialTournaments: StandaloneTournamentSummaryView[] = [];
  try {
    const res = await fetch(`${getApiBaseUrl()}/tournaments?limit=50`, {
      headers: { "x-locale": locale },
      cache: "no-store"
    });
    if (res.ok) {
      const data = (await res.json().catch(() => null)) as {
        items?: StandaloneTournamentSummaryView[];
      } | null;
      if (data?.items) {
        initialTournaments = data.items;
      }
    }
  } catch {
    initialTournaments = [];
  }

  return (
    <Suspense fallback={<PageCardsSkeleton />}>
      <PageFrame className="py-10">
        <TournamentsExplorerClient initialTournaments={initialTournaments} />
      </PageFrame>
    </Suspense>
  );
}
