import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import { EventDetailClient } from "@/components/events/event-detail-client";
import type {
  EventRecordView,
  EventTagItem
} from "@/components/events/event-types";
import { PageFrame } from "@/components/shared/page-frame";
import { getApiBaseUrl } from "@/lib/api/config";
import { buildLocaleAlternates, getOgLocale, getSiteUrl, SITE_NAME } from "@/lib/seo";

type EventDetailPageProps = {
  params: Promise<{
    locale: string;
    eventId: string;
  }>;
};

export async function generateMetadata({
  params
}: EventDetailPageProps): Promise<Metadata> {
  const { locale, eventId } = await params;
  const res = await fetch(
    `${getApiBaseUrl()}/events/${encodeURIComponent(eventId)}`,
    {
      headers: { "x-locale": locale },
      cache: "no-store"
    }
  ).catch(() => null);

  if (!res?.ok) {
    return {
      title: `Event | ${SITE_NAME}`
    };
  }

  const event = (await res.json().catch(() => null)) as EventRecordView | null;
  if (!event) {
    return {
      title: `Event | ${SITE_NAME}`
    };
  }

  const location = [event.city, event.state, event.country].filter(Boolean).join(", ");
  const description =
    event.description?.trim().slice(0, 160) ||
    `${event.title}${location ? ` — ${location}` : ""}. Table tennis event on ${SITE_NAME}.`;
  const alternates = buildLocaleAlternates(locale, `/events/${encodeURIComponent(event.id)}`);

  return {
    title: `${event.title} | ${SITE_NAME}`,
    description,
    alternates,
    openGraph: {
      title: `${event.title} | ${SITE_NAME}`,
      description,
      url: alternates.canonical as string,
      siteName: SITE_NAME,
      locale: getOgLocale(locale),
      type: "website",
      ...(event.imageUrl ? { images: [{ url: event.imageUrl, alt: event.title }] } : {})
    },
    twitter: {
      card: event.imageUrl ? "summary_large_image" : "summary",
      title: `${event.title} | ${SITE_NAME}`,
      description,
      ...(event.imageUrl ? { images: [event.imageUrl] } : {})
    }
  };
}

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

  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: event.title,
    description: event.description || undefined,
    startDate: event.startAt,
    endDate: event.endAt || event.startAt,
    eventStatus: "https://schema.org/EventScheduled",
    sport: "Table Tennis",
    url: `${siteUrl}/${locale}/events/${encodeURIComponent(event.id)}`,
    image: event.imageUrl || undefined,
    location: {
      "@type": "Place",
      name: event.address || event.city || event.title,
      address: {
        "@type": "PostalAddress",
        streetAddress: event.address || undefined,
        addressLocality: event.city || undefined,
        addressRegion: event.state || undefined,
        addressCountry: event.country || undefined
      }
    }
  };

  return (
    <PageFrame className="py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <EventDetailClient initialEvent={event} availableTags={availableTags} />
    </PageFrame>
  );
}
