import { Suspense } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { AppDashboardClient } from "@/components/app/app-dashboard-client";
import type { LandingClubItem, LandingEventItem } from "@/components/landing/landing-page-view";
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

  if (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    const { getToken } = await auth.protect();
    const [token, clerkUser] = await Promise.all([
      getToken(),
      currentUser().catch(() => null)
    ]);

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
    firstName = clerkUser?.firstName?.trim() || profile.username;
    defaultLocation = [profile.city, profile.state, profile.country]
      .filter(Boolean)
      .join(", ");
  }

  const [events, clubs] = await Promise.all([
    fetchPublicDashboardList<LandingEventItem>("/events?page=1&limit=24"),
    fetchPublicDashboardList<LandingClubItem>("/clubs?page=1&limit=24")
  ]);

  return (
    <AppDashboardClient
      username={username}
      firstName={firstName}
      defaultLocation={defaultLocation}
      locale={locale}
      initialEvents={events}
      initialClubs={clubs}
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
