import { Suspense } from "react";
import { PageFrame } from "@/components/shared/page-frame";
import {
  EventsMarketplaceClient,
  type EventRecordView
} from "@/components/events/events-marketplace-client";
import { PageCardsSkeleton } from "@/components/ui/skeleton";
import { getApiBaseUrl } from "@/lib/api/config";

export const revalidate = 60;

type EventsPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export default async function EventsPage({ params }: EventsPageProps) {
  const { locale } = await params;

  let initialEvents: EventRecordView[] = [];

  try {
    const response = await fetch(`${getApiBaseUrl()}/events`, {
      headers: { "x-locale": locale },
      next: { revalidate: 60 }
    });
    if (response.ok) {
      const data = (await response.json().catch(() => null)) as {
        items?: EventRecordView[];
      } | null;
      if (data?.items) {
        initialEvents = data.items;
      }
    }
  } catch {
    initialEvents = [];
  }

  return (
    <Suspense fallback={<PageCardsSkeleton />}>
      <PageFrame className="py-10">
        <EventsMarketplaceClient initialEvents={initialEvents} />
      </PageFrame>
    </Suspense>
  );
}
