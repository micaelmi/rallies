import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import {
  AppDashboardClient,
  type DashboardClubItem,
  type DashboardEventItem
} from "@/components/app/app-dashboard-client";
import type {
  ClubAnnouncementFeedItemView,
  MyClubMembershipSummaryView
} from "@/components/clubs/club-types";
import { PageFrame } from "@/components/shared/page-frame";
import { PageCardsSkeleton } from "@/components/ui/skeleton";
import { getApiBaseUrl } from "@/lib/api/config";

type AppHomePageProps = {
  params: Promise<{
    locale: string;
  }>;
};

type OwnProfileSummary = {
  username: string;
  fullName?: string | null;
  country: string;
  city: string | null;
  state: string | null;
};

async function fetchPublicDashboardList<T>(path: string): Promise<T[]> {
  try {
    const res = await fetch(`${getApiBaseUrl()}${path}`, {
      cache: "no-store"
    });
    if (!res.ok) {
      return [];
    }
    const payload = (await res.json()) as { items?: T[] };
    return Array.isArray(payload.items) ? payload.items : [];
  } catch {
    return [];
  }
}

async function AuthenticatedAppHome({ locale }: { locale: string }) {
  let username = "player";
  let firstName = "Player";
  let defaultLocation = "";
  let ssrToken: string | null = null;

  if (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    const { getToken } = await auth.protect();
    const token = await getToken();
    ssrToken = token;

    let profile: OwnProfileSummary | null = null;

    if (token) {
      const res = await fetch(`${getApiBaseUrl()}/profiles/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "x-locale": locale
        },
        cache: "no-store"
      }).catch(() => null);

      if (res && res.status === 404) {
        redirect(`/${locale}/profiles/setup`);
      }

      if (res && res.ok) {
        profile = (await res.json()) as OwnProfileSummary;
      }
    }

    if (!profile) {
      redirect(`/${locale}/profiles/setup`);
    }

    username = profile.username;
    firstName = profile.fullName?.trim() || profile.username;
    defaultLocation = [profile.city, profile.state, profile.country]
      .filter(Boolean)
      .join(", ");
  }

  const [events, clubs, clubAnnouncements, myClubs] = await Promise.all([
    fetch(`${getApiBaseUrl()}/events/marketplace?limitPerSection=12`, {
      cache: "no-store"
    })
      .then(async (res) => {
        if (!res.ok) return [] as DashboardEventItem[];
        const payload = (await res.json()) as {
          promoted?: DashboardEventItem[];
          ongoing?: DashboardEventItem[];
          upcoming?: DashboardEventItem[];
        };
        const merged = [
          ...(Array.isArray(payload.promoted) ? payload.promoted : []),
          ...(Array.isArray(payload.ongoing) ? payload.ongoing : []),
          ...(Array.isArray(payload.upcoming) ? payload.upcoming : [])
        ];
        const nowMs = Date.now();
        const seen = new Set<string>();
        const activeEvents: DashboardEventItem[] = [];
        for (const item of merged) {
          if (seen.has(item.id)) continue;
          if (item.endAt && new Date(item.endAt).getTime() < nowMs) continue;
          seen.add(item.id);
          activeEvents.push(item);
        }
        return activeEvents;
      })
      .catch(() => [] as DashboardEventItem[]),
    fetchPublicDashboardList<DashboardClubItem>("/clubs?page=1&limit=24"),
    ssrToken
      ? fetch(`${getApiBaseUrl()}/clubs/announcements/feed?page=1&limit=10`, {
          headers: { Authorization: `Bearer ${ssrToken}` },
          cache: "no-store"
        })
          .then(async (res) => {
            if (!res.ok) return [] as ClubAnnouncementFeedItemView[];
            const payload = (await res.json()) as {
              items?: ClubAnnouncementFeedItemView[];
            };
            return Array.isArray(payload.items) ? payload.items : [];
          })
          .catch(() => [] as ClubAnnouncementFeedItemView[])
      : Promise.resolve([] as ClubAnnouncementFeedItemView[]),
    ssrToken
      ? fetch(`${getApiBaseUrl()}/clubs/memberships/me`, {
          headers: { Authorization: `Bearer ${ssrToken}` },
          cache: "no-store"
        })
          .then(async (res) => {
            if (!res.ok) return [] as MyClubMembershipSummaryView[];
            const payload = (await res.json()) as {
              items?: MyClubMembershipSummaryView[];
            };
            return Array.isArray(payload.items) ? payload.items : [];
          })
          .catch(() => [] as MyClubMembershipSummaryView[])
      : Promise.resolve([] as MyClubMembershipSummaryView[])
  ]);

  return (
    <AppDashboardClient
      username={username}
      firstName={firstName}
      defaultLocation={defaultLocation}
      locale={locale}
      initialEvents={events}
      initialClubs={clubs}
      initialClubAnnouncements={clubAnnouncements}
      initialMyClubs={myClubs}
    />
  );
}

export default async function AppHomePage({ params }: AppHomePageProps) {
  const { locale } = await params;

  return (
    <PageFrame className="py-10">
      <Suspense fallback={<PageCardsSkeleton />}>
        <AuthenticatedAppHome locale={locale} />
      </Suspense>
    </PageFrame>
  );
}
