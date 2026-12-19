import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { notFound, redirect } from "next/navigation";
import { EventManageClient } from "@/components/events/event-manage-client";
import type {
  EventRecordView,
  EventTagItem
} from "@/components/events/event-types";
import { PageFrame } from "@/components/shared/page-frame";
import { getApiBaseUrl } from "@/lib/api/config";

type EventManagePageProps = {
  params: Promise<{
    locale: string;
    eventId: string;
  }>;
  searchParams: Promise<{
    created?: string;
  }>;
};

type IdentitySummary = {
  userId?: string;
  role?: "USER" | "PLATFORM_ADMIN";
};

async function ProtectedEventManageView({
  locale,
  eventId,
  justCreated
}: {
  locale: string;
  eventId: string;
  justCreated: boolean;
}) {
  let token: string | null = null;
  if (
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
    process.env.CLERK_SECRET_KEY
  ) {
    await auth.protect();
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

  const [eventRes, tagsRes, identityRes] = await Promise.all([
    fetch(`${getApiBaseUrl()}/events/${encodeURIComponent(eventId)}`, {
      headers,
      cache: "no-store"
    }).catch(() => null),
    fetch(`${getApiBaseUrl()}/events/tags`, {
      headers: { "x-locale": locale },
      cache: "no-store"
    }).catch(() => null),
    fetch(`${getApiBaseUrl()}/identity/me`, {
      headers,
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

  const identity = identityRes?.ok
    ? ((await identityRes.json().catch(() => null)) as IdentitySummary | null)
    : null;

  const isAdmin = identity?.role === "PLATFORM_ADMIN";
  const isOwner = Boolean(identity?.userId && identity.userId === event.createdById);

  if (identity?.userId && !isOwner && !isAdmin) {
    redirect(`/${locale}/events/${encodeURIComponent(eventId)}`);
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
      <EventManageClient
        initialEvent={event}
        availableTags={availableTags}
        justCreated={justCreated}
        isAdmin={isAdmin}
      />
    </PageFrame>
  );
}

export default async function EventManagePage({
  params,
  searchParams
}: EventManagePageProps) {
  const [{ locale, eventId }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams
  ]);

  return (
    <Suspense fallback={null}>
      <ProtectedEventManageView
        locale={locale}
        eventId={eventId}
        justCreated={resolvedSearchParams.created === "1"}
      />
    </Suspense>
  );
}
