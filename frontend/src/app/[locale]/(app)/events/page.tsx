import { Suspense } from "react";
import { PageFrame } from "@/components/shared/page-frame";
import { EventsMarketplaceClient } from "@/components/events/events-marketplace-client";
import type {
  EventsMarketplaceData,
  EventTagItem
} from "@/components/events/event-types";
import { PageCardsSkeleton } from "@/components/ui/skeleton";
import { getApiBaseUrl } from "@/lib/api/config";

export const dynamic = "force-dynamic";

type EventsPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

const EMPTY_MARKETPLACE: EventsMarketplaceData = {
  promoted: [],
  upcoming: [],
  ongoing: [],
  finished: []
};

export default async function EventsPage({ params }: EventsPageProps) {
  const { locale } = await params;

  let initialMarketplace: EventsMarketplaceData = EMPTY_MARKETPLACE;
  let availableTags: EventTagItem[] = [];

  try {
    const [marketplaceRes, tagsRes] = await Promise.all([
      fetch(`${getApiBaseUrl()}/events/marketplace`, {
        headers: { "x-locale": locale },
        cache: "no-store"
      }).catch(() => null),
      fetch(`${getApiBaseUrl()}/events/tags`, {
        headers: { "x-locale": locale },
        cache: "no-store"
      }).catch(() => null)
    ]);

    if (marketplaceRes?.ok) {
      const data = (await marketplaceRes
        .json()
        .catch(() => null)) as EventsMarketplaceData | null;
      if (data) {
        initialMarketplace = {
          promoted: data.promoted ?? [],
          upcoming: data.upcoming ?? [],
          ongoing: data.ongoing ?? [],
          finished: data.finished ?? []
        };
      }
    }

    if (tagsRes?.ok) {
      const data = (await tagsRes.json().catch(() => null)) as {
        items?: EventTagItem[];
      } | null;
      if (data?.items) {
        availableTags = data.items;
      }
    }
  } catch {
    initialMarketplace = EMPTY_MARKETPLACE;
    availableTags = [];
  }

  return (
    <Suspense fallback={<PageCardsSkeleton />}>
      <PageFrame className="py-10">
        <EventsMarketplaceClient
          initialMarketplace={initialMarketplace}
          availableTags={availableTags}
        />
      </PageFrame>
    </Suspense>
  );
}
