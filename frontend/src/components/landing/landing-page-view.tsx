import { ArrowDown, ArrowRight, Calendar, MapPin, Sparkles, Trophy, User, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { tactileButtonClasses } from "@/components/shared/tactile-button-styles";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { isEventActivelyBoosted } from "@/components/events/event-types";
import { FreeScoreboardDemo } from "./free-scoreboard-demo";

export type LandingEventItem = {
  id: string;
  title: string;
  city: string | null;
  state: string | null;
  country: string | null;
  startAt: string;
  isBoosted: boolean;
  boostedUntil?: string | null;
};

export type LandingClubItem = {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  state: string | null;
  country: string | null;
  memberCount?: number;
};

type LandingPageViewProps = {
  locale: string;
  events: LandingEventItem[];
  clubs: LandingClubItem[];
};

export async function LandingPageView({ locale, events, clubs }: LandingPageViewProps) {
  const t = await getTranslations({ locale, namespace: "landing" });

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });

  const visibleEvents = events.slice(0, 4);
  const visibleClubs = clubs.slice(0, 4);

  return (
    <div className="space-y-14 sm:space-y-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-[32px] border border-border bg-card px-6 py-10 shadow-soft sm:px-10 sm:py-14">
        <div className="relative z-10 grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-6">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
              {t("eyebrow")}
            </p>
            <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              {t("title")}
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t("description")}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/sign-up"
                className={tactileButtonClasses("blue", "lg", "rounded-xl px-6 font-semibold")}
                data-testid="hero-signup-cta"
              >
                {t("primaryCta")}
              </Link>
              <a
                href="#free-scoreboard"
                className={tactileButtonClasses("slate", "lg", "gap-2 rounded-xl px-6 font-semibold")}
              >
                {t("secondaryCta")}
                <ArrowDown className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Pingo Mascot Hero Visual + Floating Feature Badges */}
          <div className="relative flex min-h-[320px] items-center justify-center sm:min-h-[360px]">
            <div
              data-testid="landing-hero-mascot"
              className="relative flex h-64 w-64 items-center justify-center rounded-full border border-sky-400/20 bg-gradient-to-br from-sky-500/15 via-emerald-500/10 to-transparent shadow-2xl shadow-sky-950/50 sm:h-72 sm:w-72"
            >
              <img
                src="/mascot-1.svg"
                alt="Pingo — Rallies table tennis mascot"
                className="relative h-56 w-56 object-contain drop-shadow-2xl sm:h-64 sm:w-64"
              />
            </div>

            {/* Floating badge: Clubs */}
            <div className="animate-rallies-float absolute left-0 top-3 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground shadow-md sm:left-2">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-sky-400" />
                {t("badges.clubs")}
              </span>
            </div>

            {/* Floating badge: Events */}
            <div className="animate-rallies-float-delayed absolute right-0 top-10 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground shadow-md sm:right-2">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-amber-400" />
                {t("badges.events")}
              </span>
            </div>

            {/* Floating badge: Profiles */}
            <div className="animate-rallies-float absolute bottom-12 left-0 hidden rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground shadow-md sm:inline-flex">
              <span className="inline-flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-emerald-400" />
                {t("badges.profiles")}
              </span>
            </div>

            {/* Floating badge: Scoreboard with "Try it now" + ArrowDown */}
            <a
              href="#free-scoreboard"
              data-testid="hero-try-scoreboard-link"
              className="animate-rallies-float-delayed group absolute bottom-2 right-0 inline-flex items-center gap-2 rounded-full border border-primary/50 bg-card px-4 py-2 text-xs font-semibold text-foreground shadow-lg transition-colors hover:bg-accent sm:right-2"
            >
              <Trophy className="h-3.5 w-3.5 text-primary" />
              <span>{t("badges.scoreboard")}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] text-primary-foreground">
                {t("badges.tryItNow")}
                <ArrowDown className="h-3 w-3 transition-transform group-hover:translate-y-0.5" />
              </span>
            </a>
          </div>
        </div>
      </section>

      {/* Events Preview Row (max 4 cards) */}
      <section className="space-y-5" data-testid="landing-events-section">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t("eventsPreview.title")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("eventsPreview.subtitle")}</p>
          </div>

          <Link
            href={`/sign-up?redirect_url=/${locale}/events`}
            data-testid="events-see-more-btn"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "gap-1.5 self-start rounded-full sm:self-auto"
            )}
          >
            {t("eventsPreview.seeMore")}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {visibleEvents.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              {t("eventsPreview.empty")}
            </CardContent>
          </Card>
        ) : (
          <div
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
            data-testid="landing-events-row"
          >
            {visibleEvents.map((event) => (
              <Link
                key={event.id}
                href={`/sign-up?redirect_url=/${locale}/events/${event.id}`}
                className="block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Card
                  data-testid="landing-event-card"
                  className="flex h-full cursor-pointer flex-col justify-between transition-all hover:-translate-y-0.5 hover:border-primary/40"
                >
                  <CardHeader className="space-y-2 pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5 text-primary" />
                        {dateFormatter.format(new Date(event.startAt))}
                      </span>
                      {isEventActivelyBoosted(event) ? (
                        <Badge className="gap-1 bg-amber-500/20 text-amber-300">
                          <Sparkles className="h-3 w-3" />
                          {t("eventsPreview.boosted")}
                        </Badge>
                      ) : null}
                    </div>
                    <CardTitle className="line-clamp-2 text-base">{event.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {[event.city, event.state, event.country].filter(Boolean).join(", ") || "—"}
                      </span>
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Clubs Preview Row (max 4 cards) */}
      <section className="space-y-5" data-testid="landing-clubs-section">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t("clubsPreview.title")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("clubsPreview.subtitle")}</p>
          </div>

          <Link
            href={`/sign-up?redirect_url=/${locale}/clubs`}
            data-testid="clubs-see-more-btn"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "gap-1.5 self-start rounded-full sm:self-auto"
            )}
          >
            {t("clubsPreview.seeMore")}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {visibleClubs.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              {t("clubsPreview.empty")}
            </CardContent>
          </Card>
        ) : (
          <div
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
            data-testid="landing-clubs-row"
          >
            {visibleClubs.map((club) => (
              <Link
                key={club.id}
                href={`/sign-up?redirect_url=/${locale}/clubs/${encodeURIComponent(club.slug)}`}
                className="block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Card
                  data-testid="landing-club-card"
                  className="flex h-full cursor-pointer flex-col justify-between transition-all hover:-translate-y-0.5 hover:border-primary/40"
                >
                  <CardHeader className="space-y-2 pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="gap-1 text-xs">
                        <Users className="h-3 w-3 text-primary" />
                        {t("clubsPreview.members", { count: club.memberCount ?? 0 })}
                      </Badge>
                    </div>
                    <CardTitle className="line-clamp-2 text-base">{club.name}</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {[club.city, club.state, club.country].filter(Boolean).join(", ") || "—"}
                      </span>
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Free Scoreboard Demo Section */}
      <FreeScoreboardDemo />
    </div>
  );
}
