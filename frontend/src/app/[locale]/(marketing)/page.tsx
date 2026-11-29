import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { PageFrame } from "@/components/shared/page-frame";
import {
  LandingPageView,
  type LandingClubItem,
  type LandingEventItem
} from "@/components/landing/landing-page-view";
import { getApiBaseUrl } from "@/lib/api/config";

type LandingPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

async function fetchPublicList<T>(path: string, locale: string): Promise<T[]> {
  try {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      headers: { "x-locale": locale },
      next: { revalidate: 60 }
    });
    if (!response.ok) {
      return [];
    }
    const data = (await response.json().catch(() => null)) as { items?: T[] } | null;
    return Array.isArray(data?.items) ? data.items : [];
  } catch {
    return [];
  }
}

export default async function LandingPage({ params }: LandingPageProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  if (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    const { userId } = await auth();
    if (userId) {
      redirect(`/${locale}/app`);
    }
  }

  const [events, clubs] = await Promise.all([
    fetchPublicList<LandingEventItem>("/events?page=1&limit=4", locale),
    fetchPublicList<LandingClubItem>("/clubs?page=1&limit=4", locale)
  ]);

  return (
    <PageFrame className="py-8 sm:py-12">
      <LandingPageView
        locale={locale}
        events={events.slice(0, 4)}
        clubs={clubs.slice(0, 4)}
      />
    </PageFrame>
  );
}
