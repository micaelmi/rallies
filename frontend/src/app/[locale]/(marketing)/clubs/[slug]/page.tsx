import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import { PageFrame } from "@/components/shared/page-frame";
import { ClubDetailClient } from "@/components/clubs/club-detail-client";
import type { ClubDetailView } from "@/components/clubs/club-types";
import { getApiBaseUrl } from "@/lib/api/config";

type ClubDetailPageProps = {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
  searchParams: Promise<{
    tab?: string;
    announcementId?: string;
  }>;
};

const VALID_TABS = new Set(["overview", "announcements", "location", "members", "plan"]);

export default async function ClubDetailPage({
  params,
  searchParams
}: ClubDetailPageProps) {
  const [{ locale, slug }, query] = await Promise.all([params, searchParams]);
  const initialTab =
    query.tab && VALID_TABS.has(query.tab)
      ? (query.tab as "overview" | "announcements" | "location" | "members" | "plan")
      : "overview";
  const initialAnnouncementId = query.announcementId?.trim() || null;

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

  const response = await fetch(
    `${getApiBaseUrl()}/clubs/${encodeURIComponent(slug)}`,
    {
      headers: {
        "x-locale": locale,
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      cache: "no-store"
    }
  ).catch(() => null);

  if (!response || response.status === 404 || !response.ok) {
    notFound();
  }

  const club = (await response.json().catch(() => null)) as ClubDetailView | null;
  if (!club) {
    notFound();
  }

  return (
    <PageFrame className="py-10">
      <ClubDetailClient
        initialClub={club}
        initialTab={initialTab}
        initialAnnouncementId={initialAnnouncementId}
      />
    </PageFrame>
  );
}
