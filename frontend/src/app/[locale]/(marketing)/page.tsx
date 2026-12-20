import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ClubPennantItem } from "@/components/clubs/club-pennant-card";
import type { EventPassCardItem } from "@/components/events/event-pass-card";
import { PageFrame } from "@/components/shared/page-frame";
import { LandingPageView } from "@/components/landing/landing-page-view";
import { getApiBaseUrl } from "@/lib/api/config";
import { buildLocaleAlternates, getOgLocale, getSiteUrl, SITE_NAME } from "@/lib/seo";

type LandingPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export async function generateMetadata({
  params
}: LandingPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata" });
  const title = t("title");
  const description = t("description");
  const keywords = t("keywords")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  const alternates = buildLocaleAlternates(locale);

  return {
    title,
    description,
    keywords,
    alternates,
    openGraph: {
      title,
      description,
      url: alternates.canonical as string,
      siteName: SITE_NAME,
      locale: getOgLocale(locale),
      alternateLocale: [getOgLocale(locale === "pt-BR" ? "en" : "pt-BR")],
      type: "website"
    },
    twitter: {
      card: "summary_large_image",
      title,
      description
    }
  };
}

async function fetchPublicData<T>(path: string, locale: string): Promise<T | null> {
  try {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      headers: { "x-locale": locale },
      next: { revalidate: 60 }
    });
    return response.ok ? (await response.json()) as T : null;
  } catch {
    return null;
  }
}

async function fetchLandingEvents(locale: string): Promise<EventPassCardItem[]> {
  const data = await fetchPublicData<{ upcoming: EventPassCardItem[]; ongoing: EventPassCardItem[] }>("/events/marketplace?limitPerSection=4", locale);
  if (!data) return [];
  return [...data.ongoing, ...data.upcoming]
    .sort((a, b) => Number(b.isBoosted) - Number(a.isBoosted) || Date.parse(a.startAt) - Date.parse(b.startAt))
    .slice(0, 4);
}

async function fetchLandingClubs(locale: string): Promise<ClubPennantItem[]> {
  const clubs: ClubPennantItem[] = [];
  let page = 1;
  let total: number;
  do {
    const data = await fetchPublicData<{ items: ClubPennantItem[]; total: number }>(`/clubs?page=${page}&limit=50`, locale);
    if (!data || !data.items.length) break;
    clubs.push(...data.items);
    total = data.total;
    page++;
  } while (clubs.length < total);
  const featured = clubs.filter((club) => club.tier === "SUPER");
  for (let i = featured.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [featured[i], featured[j]] = [featured[j], featured[i]];
  }
  const remaining = clubs.filter((club) => club.tier !== "SUPER")
    .sort((a, b) => (b.memberCount ?? 0) - (a.memberCount ?? 0));
  return [...featured, ...remaining].slice(0, 4);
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

  const [events, clubs, tMeta, tFaq] = await Promise.all([
    fetchLandingEvents(locale),
    fetchLandingClubs(locale),
    getTranslations({ locale, namespace: "metadata" }),
    getTranslations({ locale, namespace: "landing.faq.items" })
  ]);

  const siteUrl = getSiteUrl();
  const faqKeys = ["q1", "q2", "q3", "q4", "q5"] as const;

  const jsonLdGraph: Record<string, unknown>[] = [
    {
      "@type": "Organization",
      name: SITE_NAME,
      url: siteUrl,
      logo: `${siteUrl}/icons/icon-512x512.png`,
      description: tMeta("description")
    },
    {
      "@type": "WebApplication",
      name: SITE_NAME,
      url: `${siteUrl}/${locale}`,
      applicationCategory: "SportsApplication",
      operatingSystem: "Web, iOS, Android",
      inLanguage: locale,
      description: tMeta("description"),
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: locale === "pt-BR" ? "BRL" : "USD"
      }
    },
    {
      "@type": "FAQPage",
      mainEntity: faqKeys.map((key) => ({
        "@type": "Question",
        name: tFaq(`${key}.question`),
        acceptedAnswer: {
          "@type": "Answer",
          text: tFaq(`${key}.answer`)
        }
      }))
    }
  ];

  if (events.length > 0) {
    jsonLdGraph.push({
      "@type": "ItemList",
      name: locale === "pt-BR" ? "Próximos Eventos de Tênis de Mesa" : "Upcoming Table Tennis Events",
      itemListElement: events.slice(0, 4).map((event, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "SportsEvent",
          name: event.title,
          startDate: event.startAt,
          sport: "Table Tennis",
          url: `${siteUrl}/${locale}/events/${encodeURIComponent(event.id)}`,
          location: {
            "@type": "Place",
            name: [event.city, event.state, event.country].filter(Boolean).join(", ") || event.title
          }
        }
      }))
    });
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": jsonLdGraph
  };

  return (
    <div className="dark" style={{ colorScheme: "dark" }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PageFrame className="py-8 sm:py-12">
        <LandingPageView
          locale={locale}
          events={events.slice(0, 4)}
          clubs={clubs.slice(0, 4)}
        />
      </PageFrame>
    </div>
  );
}
