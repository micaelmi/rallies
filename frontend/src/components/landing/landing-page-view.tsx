import {
  ArrowDown,
  ArrowRight,
  Award,
  CheckCircle2,
  Coins,
  GitMerge,
  Globe,
  Medal,
  Radio,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trophy,
  Users
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import {
  ClubPennantCard,
  type ClubPennantItem
} from "@/components/clubs/club-pennant-card";
import {
  EventPassCard,
  type EventPassCardItem
} from "@/components/events/event-pass-card";
import {
  PaddleIcon,
  PenholdIcon,
  ThreeStarBallIcon
} from "@/components/shared/sport-svgs";
import { tactileButtonClasses } from "@/components/shared/tactile-button-styles";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FreeScoreboardDemo } from "./free-scoreboard-demo";
import { LandingFaqSection } from "./landing-faq-section";
import { getShowcaseClubs, getShowcaseEvents } from "./landing-showcase-data";

export type LandingEventItem = EventPassCardItem;
export type LandingClubItem = ClubPennantItem & { country: string | null };

type LandingPageViewProps = {
  locale: string;
  events: EventPassCardItem[];
  clubs: ClubPennantItem[];
};

type DisplayEvent = {
  item: EventPassCardItem;
  isExample: boolean;
};

type DisplayClub = {
  item: ClubPennantItem;
  isExample: boolean;
};

export async function LandingPageView({
  locale,
  events,
  clubs
}: LandingPageViewProps) {
  const [t, tClubs] = await Promise.all([
    getTranslations({ locale, namespace: "landing" }),
    getTranslations({ locale, namespace: "clubs" })
  ]);

  const realEvents = events.slice(0, 4);
  const showcaseEvents = getShowcaseEvents(locale).map((event, index) => {
    const start = new Date();
    start.setUTCDate(start.getUTCDate() + 14 + index * 14);
    return { ...event, startAt: start.toISOString(), endAt: start.toISOString(), isBoosted: false, boostedUntil: null };
  });
  const displayEvents: DisplayEvent[] = [
    ...realEvents.map((item) => ({ item, isExample: false })),
    ...showcaseEvents
      .slice(0, Math.max(0, 4 - realEvents.length))
      .map((item) => ({ item, isExample: true }))
  ];

  const realClubs = clubs.slice(0, 4);
  const showcaseClubs = getShowcaseClubs(locale);
  const displayClubs: DisplayClub[] = [
    ...realClubs.map((item) => ({ item, isExample: false })),
    ...showcaseClubs
      .slice(0, Math.max(0, 4 - realClubs.length))
      .map((item) => ({ item, isExample: true }))
  ];

  return (
    <div className="space-y-16 sm:space-y-24">
      {/* 1. Hero Section — Outcome Copy + Tactile CTAs + Mascot & Product Proof Composite */}
      <section className="relative overflow-hidden rounded-[32px] border border-[#1E3354] bg-[#0F1E36]/95 px-6 py-10 shadow-2xl shadow-black/40 sm:px-10 sm:py-14">
        {/* Decorative court glow & subtle center net lines */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-blue-600/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-20 h-72 w-72 rounded-full bg-rose-600/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)",
            backgroundSize: "48px 48px"
          }}
        />

        <div className="relative z-10 grid items-center gap-10 lg:grid-cols-[1.12fr_0.88fr]">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/10 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300 sm:text-xs">
              <ThreeStarBallIcon className="h-3.5 w-3.5 text-amber-300" />
              <span>{t("eyebrow")}</span>
            </div>

            <h1 className="max-w-2xl font-heading text-4xl font-bold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              {t("title")}
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t("description")}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/sign-up"
                className={tactileButtonClasses(
                  "blue",
                  "lg",
                  "gap-2 rounded-xl px-6 font-semibold"
                )}
                data-testid="hero-signup-cta"
              >
                {t("primaryCta")}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#free-scoreboard"
                data-testid="hero-try-scoreboard-link"
                className={tactileButtonClasses(
                  "slate",
                  "lg",
                  "gap-2 rounded-xl px-6 font-semibold"
                )}
              >
                {t("secondaryCta")}
                <ArrowDown className="h-4 w-4" />
              </a>
            </div>

            {/* Compact Trust Strip */}
            <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-medium text-muted-foreground sm:text-sm">
              <li className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>{t("trustStrip.freeForPlayers")}</span>
              </li>
              <li className="inline-flex items-center gap-1.5">
                <Smartphone className="h-4 w-4 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
                <span>{t("trustStrip.pwaReady")}</span>
              </li>
              <li className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 shrink-0 text-amber-300" />
                <span>{t("trustStrip.singlesDoublesClubs")}</span>
              </li>
            </ul>
          </div>

          {/* Right: Pingo Mascot + Product Proof Composite */}
          <div className="relative mx-auto grid w-full max-w-[440px] grid-cols-2 items-end gap-3">
            <div
              data-testid="landing-hero-mascot"
              className="relative col-span-2 mx-auto flex h-56 w-56 items-center justify-center rounded-full border border-sky-400/25 bg-gradient-to-br from-blue-600/25 via-emerald-500/10 to-rose-600/15 shadow-2xl shadow-blue-950/60 sm:h-72 sm:w-72"
            >
              <img
                src="/mascot-2.png"
                alt={t("heroShowcase.mascotAlt")}
                width={240}
                height={240}
                fetchPriority="high"
                className="relative h-48 w-48 object-contain drop-shadow-2xl sm:h-60 sm:w-60"
              />
            </div>

            {/* Layered Athlete Trading Card Preview (Top-Left) */}
            <div className="animate-rallies-float relative z-20 w-full -rotate-3 rounded-2xl border border-amber-400/45 bg-[#070D19]/95 p-3 shadow-xl shadow-black/50 backdrop-blur-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                  {t("heroShowcase.athleteCategory")}
                </span>
                <PaddleIcon className="h-4 w-4 text-rose-400" />
              </div>
              <p className="mt-2 font-heading text-sm font-bold leading-tight text-foreground">
                {t("heroShowcase.athleteName")}
              </p>
              <p className="text-[10px] text-muted-foreground">
                {t("heroShowcase.athleteHandle")} • {t("heroShowcase.athleteMeta")}
              </p>
              <div className="mt-2 flex items-center justify-between border-t border-[#1E3354] pt-1.5">
                <span className="font-display text-sm font-extrabold tracking-wide text-emerald-300 tabular-nums">
                  {t("heroShowcase.athleteRating")}
                </span>
                <Award className="h-3.5 w-3.5 text-amber-300" />
              </div>
            </div>

            {/* Layered Bracket Final Pill (Top-Right) */}
            <div className="animate-rallies-float-delayed absolute right-0 top-6 z-20 inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-[#070D19]/95 px-3 py-1.5 text-xs font-bold text-amber-300 shadow-lg shadow-black/40 backdrop-blur-sm sm:right-2">
              <Trophy className="h-3.5 w-3.5 shrink-0" />
              <span className="font-display tracking-wide tabular-nums">
                {t("heroShowcase.bracketPill")}
              </span>
            </div>

            {/* Layered Live Score Mini-Widget (Bottom-Right) */}
            <div className="animate-rallies-float-delayed relative z-20 w-full rotate-2 rounded-2xl border border-blue-400/40 bg-[#070D19]/95 p-3 shadow-xl shadow-black/50 backdrop-blur-sm">
              <div className="mb-2 flex items-center justify-between text-[10px] font-bold">
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {t("heroShowcase.liveLabel")}
                </span>
                <span className="font-display uppercase tracking-wider text-muted-foreground">
                  {t("heroShowcase.setMeta")}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-center">
                <div className="rounded-xl border border-sky-400/30 bg-gradient-to-b from-[#0B3B60] to-[#072540] px-2 py-1.5">
                  <p className="text-[9px] font-semibold uppercase text-sky-200">
                    {t("heroShowcase.sideAShort")}
                  </p>
                  <p className="font-display text-2xl font-extrabold leading-none text-white tabular-nums">
                    11
                  </p>
                  <p className="mt-0.5 text-[9px] font-bold uppercase text-emerald-300">
                    {t("heroShowcase.serveLabel")}
                  </p>
                </div>
                <div className="rounded-xl border border-rose-400/30 bg-gradient-to-b from-[#6B1420] to-[#3D0A11] px-2 py-1.5">
                  <p className="text-[9px] font-semibold uppercase text-rose-200">
                    {t("heroShowcase.sideBShort")}
                  </p>
                  <p className="font-display text-2xl font-extrabold leading-none text-white tabular-nums">
                    9
                  </p>
                  <p className="mt-0.5 text-[9px] font-semibold text-rose-200/80">
                    2 SETS
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Instant Interactive Hook — Free Touch Scoreboard Demo */}
      <FreeScoreboardDemo />

      {/* 3. Core Product Pillars Bento */}
      <section
        data-testid="landing-pillars-section"
        className="space-y-8"
        aria-labelledby="landing-pillars-heading"
      >
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300">
            {t("pillars.eyebrow")}
          </p>
          <h2
            id="landing-pillars-heading"
            className="mt-2 font-heading text-2xl font-bold tracking-tight text-foreground sm:text-4xl"
          >
            {t("pillars.title")}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            {t("pillars.subtitle")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Pillar 1: 3D Collectible Athlete Card */}
          <article className="flex flex-col justify-between overflow-hidden rounded-3xl border border-[#1E3354] bg-[#0F1E36] p-6 shadow-lg transition-colors hover:border-blue-500/45">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Badge className="border-amber-400/40 bg-amber-500/15 text-amber-300">
                  {t("pillars.athleteCard.tag")}
                </Badge>
                <Award className="h-5 w-5 text-amber-300" />
              </div>

              {/* Mini Visual Preview */}
              <div className="rounded-2xl border border-[#1E3354] bg-gradient-to-br from-[#070D19] via-[#102344] to-[#1D2D48] p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
                      <PenholdIcon className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="font-heading text-sm font-bold text-foreground">
                        {t("pillars.athleteCard.previewName")}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t("pillars.athleteCard.previewStyle")}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2 py-1 font-display text-sm font-extrabold text-emerald-300 tabular-nums">
                    {t("pillars.athleteCard.previewRating")}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-[#1E3354] pt-2.5 text-[11px] font-semibold text-amber-300">
                  <span>{t("pillars.athleteCard.previewBadge")}</span>
                  <Sparkles className="h-3.5 w-3.5" />
                </div>
              </div>

              <h3 className="font-heading text-xl font-bold text-foreground">
                {t("pillars.athleteCard.title")}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t("pillars.athleteCard.description")}
              </p>
            </div>

            <ul className="mt-5 space-y-2 border-t border-[#1E3354] pt-4 text-xs text-foreground/90">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{t("pillars.athleteCard.bullets.one")}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{t("pillars.athleteCard.bullets.two")}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{t("pillars.athleteCard.bullets.three")}</span>
              </li>
            </ul>
          </article>

          {/* Pillar 2: Tournament Brackets & League Rankings */}
          <article className="flex flex-col justify-between overflow-hidden rounded-3xl border border-[#1E3354] bg-[#0F1E36] p-6 shadow-lg transition-colors hover:border-amber-400/45">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Badge className="border-rose-400/40 bg-rose-500/15 text-rose-300">
                  {t("pillars.bracketsLeagues.tag")}
                </Badge>
                <GitMerge className="h-5 w-5 text-rose-400" />
              </div>

              {/* Mini Stepped Podium Visual */}
              <div className="rounded-2xl border border-[#1E3354] bg-gradient-to-br from-[#070D19] via-[#13223D] to-[#2B1220] p-4">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {t("pillars.bracketsLeagues.previewRound")}
                </p>
                <div className="grid grid-cols-3 items-end gap-2 pt-1 text-center">
                  <div className="rounded-t-lg border border-slate-400/40 bg-slate-500/20 px-1.5 pb-2 pt-3">
                    <Medal className="mx-auto h-4 w-4 text-slate-200" />
                    <p className="mt-1 truncate font-display text-xs font-extrabold text-slate-100">
                      {t("pillars.bracketsLeagues.previewPodium2")}
                    </p>
                  </div>
                  <div className="rounded-t-lg border border-amber-400/60 bg-amber-500/25 px-1.5 pb-2 pt-5">
                    <Trophy className="mx-auto h-5 w-5 text-amber-300" />
                    <p className="mt-1 truncate font-display text-xs font-extrabold text-amber-200">
                      {t("pillars.bracketsLeagues.previewPodium1")}
                    </p>
                  </div>
                  <div className="rounded-t-lg border border-orange-400/40 bg-orange-500/15 px-1.5 pb-1.5 pt-2">
                    <Medal className="mx-auto h-4 w-4 text-orange-300" />
                    <p className="mt-1 truncate font-display text-xs font-extrabold text-orange-200">
                      {t("pillars.bracketsLeagues.previewPodium3")}
                    </p>
                  </div>
                </div>
              </div>

              <h3 className="font-heading text-xl font-bold text-foreground">
                {t("pillars.bracketsLeagues.title")}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t("pillars.bracketsLeagues.description")}
              </p>
            </div>

            <ul className="mt-5 space-y-2 border-t border-[#1E3354] pt-4 text-xs text-foreground/90">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{t("pillars.bracketsLeagues.bullets.one")}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{t("pillars.bracketsLeagues.bullets.two")}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{t("pillars.bracketsLeagues.bullets.three")}</span>
              </li>
            </ul>
          </article>

          {/* Pillar 3: Live Broadcast & Club Hubs */}
          <article className="flex flex-col justify-between overflow-hidden rounded-3xl border border-[#1E3354] bg-[#0F1E36] p-6 shadow-lg transition-colors hover:border-emerald-400/45">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Badge className="border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
                  {t("pillars.broadcastClubs.tag")}
                </Badge>
                <Radio className="h-5 w-5 text-emerald-400" />
              </div>

              {/* Mini Broadcast Link + Club Capacity Visual */}
              <div className="space-y-2.5 rounded-2xl border border-[#1E3354] bg-gradient-to-br from-[#070D19] via-[#0B2A3F] to-[#0F1E36] p-4">
                <div className="flex items-center gap-2 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                  <span className="truncate">{t("pillars.broadcastClubs.previewUrl")}</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-foreground">
                    {t("pillars.broadcastClubs.previewClub")}
                  </span>
                  <span className="font-display text-xs font-bold text-sky-300 tabular-nums">
                    {t("pillars.broadcastClubs.previewMembers")}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#1E3354]">
                  <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-emerald-400 to-blue-500" />
                </div>
              </div>

              <h3 className="font-heading text-xl font-bold text-foreground">
                {t("pillars.broadcastClubs.title")}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t("pillars.broadcastClubs.description")}
              </p>
            </div>

            <ul className="mt-5 space-y-2 border-t border-[#1E3354] pt-4 text-xs text-foreground/90">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{t("pillars.broadcastClubs.bullets.one")}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{t("pillars.broadcastClubs.bullets.two")}</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{t("pillars.broadcastClubs.bullets.three")}</span>
              </li>
            </ul>
          </article>
        </div>
      </section>

      {/* 4A. Upcoming Events — Real EventPassCards padded with Example Showcase Cards */}
      <section className="space-y-6" data-testid="landing-events-section">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t("eventsPreview.title")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground sm:text-base">
              {t("eventsPreview.subtitle")}
            </p>
          </div>

          <Link
            href="/events"
            data-testid="events-see-more-btn"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "gap-1.5 self-start rounded-full border-[#1E3354] bg-[#0F1E36] hover:bg-[#152847] sm:self-auto"
            )}
          >
            {t("eventsPreview.seeMore")}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div
          className="grid grid-cols-1 gap-5 pt-2 sm:grid-cols-2 lg:grid-cols-4"
          data-testid="landing-events-row"
        >
          {displayEvents.map(({ item, isExample }) => (
            <EventPassCard
              key={item.id}
              event={item}
              locale={locale}
              isExample={isExample}
              hrefOverride={isExample ? "/sign-up" : undefined}
              ctaLabelOverride={isExample ? t("exampleEventCta") : undefined}
              testId="landing-event-card"
            />
          ))}
        </div>
      </section>

      {/* 4B. Featured Clubs — Real ClubPennantCards padded with Example Showcase Cards */}
      <section className="space-y-6" data-testid="landing-clubs-section">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t("clubsPreview.title")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground sm:text-base">
              {t("clubsPreview.subtitle")}
            </p>
          </div>

          <Link
            href="/clubs"
            data-testid="clubs-see-more-btn"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "gap-1.5 self-start rounded-full border-[#1E3354] bg-[#0F1E36] hover:bg-[#152847] sm:self-auto"
            )}
          >
            {t("clubsPreview.seeMore")}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div
          className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
          data-testid="landing-clubs-row"
        >
          {displayClubs.map(({ item, isExample }) => (
            <ClubPennantCard
              key={item.id}
              club={item}
              isExample={isExample}
              hrefOverride={isExample ? "/sign-up" : undefined}
              primaryCtaLabel={
                isExample ? t("exampleClubCta") : tClubs("viewDetails")
              }
              testId="landing-club-card"
            />
          ))}
        </div>
      </section>

      {/* 5. For Club Owners & Tournament Organizers (Monetization Persona Section) */}
      <section
        data-testid="landing-organizers-section"
        className="relative overflow-hidden rounded-[32px] border border-[#1E3354] bg-gradient-to-br from-[#0F1E36] via-[#0B1930] to-[#1D1220] p-6 shadow-xl sm:p-10"
        aria-labelledby="landing-organizers-heading"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-amber-500/10 blur-3xl"
        />

        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-5">
            <Badge className="border-amber-400/40 bg-amber-500/15 font-bold uppercase tracking-widest text-amber-300">
              {t("organizers.eyebrow")}
            </Badge>
            <h2
              id="landing-organizers-heading"
              className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-4xl"
            >
              {t("organizers.title")}
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t("organizers.subtitle")}
            </p>

            <ul className="grid gap-3 pt-1 sm:grid-cols-2">
              <li className="flex items-start gap-2.5 text-sm text-foreground/95">
                <GitMerge className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <span>{t("organizers.bullets.brackets")}</span>
              </li>
              <li className="flex items-start gap-2.5 text-sm text-foreground/95">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <span>{t("organizers.bullets.boosting")}</span>
              </li>
              <li className="flex items-start gap-2.5 text-sm text-foreground/95">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{t("organizers.bullets.clubs")}</span>
              </li>
              <li className="flex items-start gap-2.5 text-sm text-foreground/95">
                <Coins className="mt-0.5 h-4 w-4 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
                <span>{t("organizers.bullets.coins")}</span>
              </li>
            </ul>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/sign-up"
                className={tactileButtonClasses(
                  "blue",
                  "default",
                  "gap-2 rounded-xl px-5 font-semibold"
                )}
              >
                {t("organizers.primaryCta")}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/tournaments"
                className={tactileButtonClasses(
                  "slate",
                  "default",
                  "gap-2 rounded-xl px-5 font-semibold"
                )}
              >
                {t("organizers.secondaryCta")}
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-[#1E3354] bg-[#070D19]/80 p-5 shadow-lg sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-[#1E3354] pb-3">
              <div>
                <p className="font-heading text-base font-bold text-foreground">
                  {t("organizers.panelTitle")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("organizers.panelSubtitle")}
                </p>
              </div>
              <Globe className="h-5 w-5 text-brand-lime [.light_&]:text-brand-lime-ink" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { value: t("organizers.stat1Value"), label: t("organizers.stat1Label"), accent: "text-amber-300" },
                { value: t("organizers.stat2Value"), label: t("organizers.stat2Label"), accent: "text-sky-300" },
                { value: t("organizers.stat3Value"), label: t("organizers.stat3Label"), accent: "text-emerald-300" },
                { value: t("organizers.stat4Value"), label: t("organizers.stat4Label"), accent: "text-rose-300" }
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-[#1E3354] bg-[#0F1E36] p-4 text-center"
                >
                  <p className={cn("font-display text-3xl font-extrabold tabular-nums", stat.accent)}>
                    {stat.value}
                  </p>
                  <p className="mt-1 text-xs font-medium text-muted-foreground">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section data-testid="landing-competition-preview" aria-labelledby="competition-preview-heading" className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="self-start space-y-4 lg:sticky lg:top-24">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300">{t("competitionPreview.eyebrow")}</p>
          <h2 id="competition-preview-heading" className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">{t("competitionPreview.title")}</h2>
          <p className="max-w-lg leading-relaxed text-slate-300">{t("competitionPreview.description")}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/leagues" className={tactileButtonClasses("blue", "default", "rounded-xl px-5 font-semibold")}>{t("competitionPreview.ranking")}</Link>
            <Link href="/tournaments" className={tactileButtonClasses("slate", "default", "rounded-xl px-5 font-semibold")}>{t("competitionPreview.bracket")}</Link>
          </div>
        </div>
        <div className="space-y-6">
          {([
            ["ranking", "/league-ranking-preview.png"],
            ["groups", "/tournament-groups-preview.png"],
            ["bracket", "/tournament-bracket-preview.png"]
          ] as const).map(([key, src]) => (
            <figure key={key} className="overflow-hidden rounded-3xl border border-[#1E3354] bg-[#0F1E36] p-3 shadow-xl sm:p-4 lg:sticky lg:top-24">
              <img src={src} alt={t(`competitionPreview.${key}`)} loading="lazy" className="w-full rounded-xl border border-[#1E3354]" />
              <figcaption className="px-1 pb-1 pt-4"><h3 className="font-heading text-lg font-bold text-white">{t(`competitionPreview.${key}`)}</h3><p className="mt-1 text-sm text-slate-300">{t(`competitionPreview.${key}Description`)}</p></figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* 6. SEO-Rich FAQ Accordion */}
      <LandingFaqSection />

      {/* 7. Closing Court CTA Banner */}
      <section
        data-testid="landing-final-cta"
        className="relative overflow-hidden rounded-[32px] border border-blue-500/40 bg-gradient-to-r from-[#0B3B60] via-[#0F1E36] to-[#3D0A11] px-6 py-10 shadow-2xl sm:px-10 sm:py-12"
      >
        <div className="relative z-10 flex flex-col items-center gap-8 text-center md:flex-row md:justify-between md:text-left">
          <div className="flex flex-col items-center gap-5 md:flex-row">
            <img
              src="/mascot-4.png"
              alt={t("finalCta.mascotAlt")}
              width={112}
              height={112}
              loading="lazy"
              className="h-24 w-24 shrink-0 object-contain drop-shadow-2xl sm:h-28 sm:w-28"
            />
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300">
                {t("finalCta.eyebrow")}
              </p>
              <h2 className="font-heading text-2xl font-bold tracking-tight text-white sm:text-4xl">
                {t("finalCta.title")}
              </h2>
              <p className="max-w-xl text-sm text-slate-200/85 sm:text-base">
                {t("finalCta.description")}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
            <Link
              href="/sign-up"
              className={tactileButtonClasses(
                "blue",
                "lg",
                "gap-2 rounded-xl px-6 font-semibold"
              )}
            >
              {t("finalCta.primaryCta")}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/events"
              className={tactileButtonClasses(
                "slate",
                "lg",
                "rounded-xl px-6 font-semibold"
              )}
            >
              {t("finalCta.secondaryCta")}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
