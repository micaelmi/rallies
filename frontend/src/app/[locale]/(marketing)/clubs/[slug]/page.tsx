import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import { PageFrame } from "@/components/shared/page-frame";
import { ClubDetailClient } from "@/components/clubs/club-detail-client";
import type { ClubDetailView } from "@/components/clubs/club-types";
import { getApiBaseUrl } from "@/lib/api/config";
import { buildLocaleAlternates, getOgLocale, getSiteUrl, SITE_NAME } from "@/lib/seo";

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

const VALID_TABS = new Set(["overview", "chat", "announcements", "location", "members", "plan"]);

export async function generateMetadata({
  params
}: Pick<ClubDetailPageProps, "params">): Promise<Metadata> {
  const { locale, slug } = await params;
  const response = await fetch(
    `${getApiBaseUrl()}/clubs/${encodeURIComponent(slug)}`,
    {
      headers: { "x-locale": locale },
      cache: "no-store"
    }
  ).catch(() => null);

  if (!response?.ok) {
    return {
      title: `Club | ${SITE_NAME}`
    };
  }

  const club = (await response.json().catch(() => null)) as ClubDetailView | null;
  if (!club) {
    return {
      title: `Club | ${SITE_NAME}`
    };
  }

  const location = [club.city, club.state, club.country].filter(Boolean).join(", ");
  const description =
    club.description?.trim().slice(0, 160) ||
    `${club.name}${location ? ` — ${location}` : ""}. Table tennis club on ${SITE_NAME}.`;
  const ogImage = club.backgroundImageUrl || club.logoUrl || undefined;
  const alternates = buildLocaleAlternates(locale, `/clubs/${encodeURIComponent(club.slug)}`);

  return {
    title: `${club.name} | ${SITE_NAME}`,
    description,
    alternates,
    openGraph: {
      title: `${club.name} | ${SITE_NAME}`,
      description,
      url: alternates.canonical as string,
      siteName: SITE_NAME,
      locale: getOgLocale(locale),
      type: "website",
      ...(ogImage ? { images: [{ url: ogImage, alt: club.name }] } : {})
    },
    twitter: {
      card: ogImage ? "summary_large_image" : "summary",
      title: `${club.name} | ${SITE_NAME}`,
      description,
      ...(ogImage ? { images: [ogImage] } : {})
    }
  };
}

export default async function ClubDetailPage({
  params,
  searchParams
}: ClubDetailPageProps) {
  const [{ locale, slug }, query] = await Promise.all([params, searchParams]);
  const initialTab =
    query.tab && VALID_TABS.has(query.tab)
      ? (query.tab as "overview" | "chat" | "announcements" | "location" | "members" | "plan")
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

  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsOrganization",
    name: club.name,
    description: club.description || undefined,
    sport: "Table Tennis",
    url: `${siteUrl}/${locale}/clubs/${encodeURIComponent(club.slug)}`,
    logo: club.logoUrl || undefined,
    address: {
      "@type": "PostalAddress",
      streetAddress: club.address || undefined,
      addressLocality: club.city || undefined,
      addressRegion: club.state || undefined,
      addressCountry: club.country || undefined
    }
  };

  return (
    <PageFrame className="py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ClubDetailClient
        initialClub={club}
        initialTab={initialTab}
        initialAnnouncementId={initialAnnouncementId}
      />
    </PageFrame>
  );
}
