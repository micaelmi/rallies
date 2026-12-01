import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import { EventDetailClient } from "@/components/events/event-detail-client";
import type {
  EventRecordView,
  EventTagItem
} from "@/components/events/event-types";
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

  const [eventRes, tagsRes] = await Promise.all([
    fetch(`${getApiBaseUrl()}/events/${encodeURIComponent(eventId)}`, {
      headers: {
        "x-locale": locale,
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      cache: "no-store"
    }).catch(() => null),
    fetch(`${getApiBaseUrl()}/events/tags`, {
      headers: { "x-locale": locale },
      cache: "no-store"
    }).catch(() => null)
  ]);

  if (!eventRes || eventRes.status === 404 || !eventRes.ok) {
    notFound();
  }

  const event = (await eventRes
    .json()
    .catch(() => null)) as EventRecordView | null;
  if (!event) {
    notFound();
  }

  let availableTags: EventTagItem[] = [];
  if (tagsRes?.ok) {
    const tagsPayload = (await tagsRes.json().catch(() => null)) as {
      items?: EventTagItem[];
    } | null;
    if (tagsPayload?.items) {
      availableTags = tagsPayload.items;
    }
  }

  return (
    <PageFrame className="py-10">
      <EventDetailClient initialEvent={event} availableTags={availableTags} />
    </PageFrame>
  );
}
