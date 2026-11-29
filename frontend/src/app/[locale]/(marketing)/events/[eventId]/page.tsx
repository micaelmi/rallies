import { notFound } from "next/navigation";
import { EventDetailClient } from "@/components/events/event-detail-client";
import type { EventRecordView } from "@/components/events/events-marketplace-client";
import { PageFrame } from "@/components/shared/page-frame";
import { getApiBaseUrl } from "@/lib/api/config";

type EventDetailPageProps = {
  params: Promise<{
    locale: string;
    eventId: string;
  }>;
};

export default async function EventDetailPage({
  params
}: EventDetailPageProps) {
  const { locale, eventId } = await params;

  const response = await fetch(
    `${getApiBaseUrl()}/events/${encodeURIComponent(eventId)}`,
    {
      headers: { "x-locale": locale },
      cache: "no-store"
    }
  ).catch(() => null);

  if (!response || response.status === 404 || !response.ok) {
    notFound();
  }

  const event = (await response
    .json()
    .catch(() => null)) as EventRecordView | null;
  if (!event) {
    notFound();
  }

  return (
    <PageFrame className="py-10">
      <EventDetailClient initialEvent={event} />
    </PageFrame>
  );
}
