import { Suspense } from "react";
import { LeaguesExplorerClient } from "@/components/leagues/leagues-explorer-client";
import type { LeagueSummaryView } from "@/components/leagues/league-types";
import { PageFrame } from "@/components/shared/page-frame";
import { PageCardsSkeleton } from "@/components/ui/skeleton";
import { getApiBaseUrl } from "@/lib/api/config";

export const dynamic = "force-dynamic";

type LeaguesPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export default async function LeaguesPage({ params }: LeaguesPageProps) {
  const { locale } = await params;

  let initialLeagues: LeagueSummaryView[] = [];
  try {
    const res = await fetch(`${getApiBaseUrl()}/leagues`, {
      headers: { "x-locale": locale },
      cache: "no-store"
    });
    if (res.ok) {
      const data = (await res.json().catch(() => null)) as {
        items?: LeagueSummaryView[];
      } | null;
      if (data?.items) {
        initialLeagues = data.items;
      }
    }
  } catch {
    initialLeagues = [];
  }

  return (
    <Suspense fallback={<PageCardsSkeleton />}>
      <PageFrame className="py-10">
        <LeaguesExplorerClient initialLeagues={initialLeagues} />
      </PageFrame>
    </Suspense>
  );
}
