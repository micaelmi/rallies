import { auth } from "@clerk/nextjs/server";
import { Suspense } from "react";
import { PageFrame } from "@/components/shared/page-frame";
import {
  ClubsDirectoryClient,
  type ClubSummaryView
} from "@/components/clubs/clubs-directory-client";
import type { MyClubMembershipSummaryView } from "@/components/clubs/club-types";
import { PageCardsSkeleton } from "@/components/ui/skeleton";
import { getApiBaseUrl } from "@/lib/api/config";

type ClubsPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export default async function ClubsPage({ params }: ClubsPageProps) {
  const { locale } = await params;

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

  let initialClubs: ClubSummaryView[] = [];
  let initialMyClubs: MyClubMembershipSummaryView[] = [];

  const [clubsRes, myClubsRes] = await Promise.all([
    fetch(`${getApiBaseUrl()}/clubs`, {
      headers: { "x-locale": locale },
      cache: "no-store"
    }).catch(() => null),
    token
      ? fetch(`${getApiBaseUrl()}/clubs/memberships/me`, {
          headers: {
            "x-locale": locale,
            Authorization: `Bearer ${token}`
          },
          cache: "no-store"
        }).catch(() => null)
      : Promise.resolve(null)
  ]);

  if (clubsRes?.ok) {
    const data = (await clubsRes.json().catch(() => null)) as {
      items?: ClubSummaryView[];
    } | null;
    if (data?.items) {
      initialClubs = data.items;
    }
  }

  if (myClubsRes?.ok) {
    const data = (await myClubsRes.json().catch(() => null)) as {
      items?: MyClubMembershipSummaryView[];
    } | null;
    if (data?.items) {
      initialMyClubs = data.items;
    }
  }

  return (
    <Suspense fallback={<PageCardsSkeleton />}>
      <PageFrame className="py-10">
        <ClubsDirectoryClient
          initialClubs={initialClubs}
          initialMyClubs={initialMyClubs}
        />
      </PageFrame>
    </Suspense>
  );
}
