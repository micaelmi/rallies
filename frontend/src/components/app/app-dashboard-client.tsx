"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Crown,
  MapPin,
  Megaphone,
  Pin,
  Trophy,
  Users,
  X
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ClubPennantCard } from "@/components/clubs/club-pennant-card";
import type {
  ClubAnnouncementFeedItemView,
  ClubSummaryView,
  MyClubMembershipSummaryView,
  MyClubMembershipsResponseView
} from "@/components/clubs/club-types";
import { EventPassCard } from "@/components/events/event-pass-card";
import {
  isEventFinished,
  type EventRecordView
} from "@/components/events/event-types";
import type {
  LandingClubItem,
  LandingEventItem
} from "@/components/landing/landing-page-view";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { MascotLottie } from "@/components/shared/mascot-lottie";
import { ClubShieldCrest } from "@/components/shared/sport-svgs";
import {
  TactileButton,
  tactileButtonClasses
} from "@/components/shared/tactile-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";

const PREFERRED_LOCATION_STORAGE_KEY = "rallies:preferred-location";

export type DashboardEventItem = LandingEventItem &
  Partial<
    Pick<
      EventRecordView,
      "endAt" | "imageUrl" | "description" | "tags" | "status"
    >
  >;

export type DashboardClubItem = LandingClubItem &
  Partial<
    Pick<
      ClubSummaryView,
      | "description"
      | "logoUrl"
      | "backgroundImageUrl"
      | "backgroundColorHex"
      | "maxMembers"
      | "tier"
    >
  >;

type AppDashboardClientProps = {
  username: string;
  firstName?: string;
  defaultLocation: string;
  locale: string;
  initialEvents: DashboardEventItem[];
  initialClubs: DashboardClubItem[];
  initialClubAnnouncements?: ClubAnnouncementFeedItemView[];
  initialMyClubs?: MyClubMembershipSummaryView[];
};

function normalizeLocationTerm(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function matchesLocationFilter(
  location: {
    city: string | null;
    state: string | null;
    country: string | null;
  },
  query: string
): boolean {
  const normalizedQuery = normalizeLocationTerm(query);
  if (!normalizedQuery) {
    return true;
  }

  const haystack = normalizeLocationTerm(
    [location.city, location.state, location.country].filter(Boolean).join(" ")
  );
  return haystack.includes(normalizedQuery);
}

export function AppDashboardClient({
  username,
  firstName,
  defaultLocation,
  locale,
  initialEvents,
  initialClubs,
  initialClubAnnouncements = [],
  initialMyClubs = []
}: AppDashboardClientProps) {
  const t = useTranslations("appHome");
  const tClubs = useTranslations("clubs");
  const getToken = useOptionalAuthToken();

  const [preferredLocation, setPreferredLocation] = useState(defaultLocation);
  const [clubAnnouncements, setClubAnnouncements] = useState<
    ClubAnnouncementFeedItemView[]
  >(initialClubAnnouncements);
  const [myClubs, setMyClubs] =
    useState<MyClubMembershipSummaryView[]>(initialMyClubs);

  const displayName = firstName?.trim() || username;

  useEffect(() => {
    let cancelled = false;
    async function loadClubData() {
      try {
        const token = await getToken();
        const headers: HeadersInit = token
          ? { Authorization: `Bearer ${token}` }
          : {};
        const [feedRes, membershipsRes] = await Promise.all([
          fetch(`${getApiBaseUrl()}/clubs/announcements/feed?page=1&limit=10`, {
            headers,
            cache: "no-store"
          }),
          fetch(`${getApiBaseUrl()}/clubs/memberships/me`, {
            headers,
            cache: "no-store"
          })
        ]);

        if (!cancelled && feedRes.ok) {
          const payload = (await feedRes.json()) as {
            items?: ClubAnnouncementFeedItemView[];
          };
          if (Array.isArray(payload.items)) {
            setClubAnnouncements(payload.items);
          }
        }
        if (!cancelled && membershipsRes.ok) {
          const payload =
            (await membershipsRes.json()) as MyClubMembershipsResponseView;
          if (Array.isArray(payload.items)) {
            setMyClubs(payload.items);
          }
        }
      } catch {
        // Ignore feed fetch failure
      }
    }
    void loadClubData();
    return () => {
      cancelled = true;
    };
  }, [getToken]);

  const roleLabel = (role: MyClubMembershipSummaryView["myRole"]) => {
    if (role === "OWNER") return tClubs("status.owner");
    if (role === "ADMIN") return tClubs("status.admin");
    return tClubs("status.member");
  };

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PREFERRED_LOCATION_STORAGE_KEY);
      if (saved !== null) {
        setPreferredLocation(saved);
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  function updatePreferredLocation(nextValue: string) {
    setPreferredLocation(nextValue);
    try {
      window.localStorage.setItem(PREFERRED_LOCATION_STORAGE_KEY, nextValue);
    } catch {
      // Ignore storage access restrictions
    }
  }

  const visibleEvents = useMemo(
    () =>
      initialEvents
        .filter((event) => !event.endAt || !isEventFinished({ endAt: event.endAt }))
        .filter((event) => matchesLocationFilter(event, preferredLocation))
        .slice(0, 4),
    [initialEvents, preferredLocation]
  );

  const visibleClubs = useMemo(
    () =>
      initialClubs
        .filter((club) => matchesLocationFilter(club, preferredLocation))
        .slice(0, 4),
    [initialClubs, preferredLocation]
  );

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "pt-BR" ? "pt-BR" : "en-US", {
        month: "short",
        day: "numeric"
      }),
    [locale]
  );

  return (
    <div className="space-y-10">
      {/* Welcome Hero Banner with Court Geometry & Amber-Ringed Mascot */}
      <Card className="relative overflow-hidden rounded-2xl border-[#1E3354] bg-gradient-to-br from-[#0F1E36] via-[#0F1E36] to-[#0B3B60] p-6 shadow-soft sm:p-10 [.light_&]:border-[#c4d2b1] [.light_&]:from-[#f4f1e4] [.light_&]:via-[#e7edda] [.light_&]:to-[#d2e3dc] [.light_&]:shadow-md">
        <div className="relative z-10 grid items-center gap-8 md:grid-cols-[1.25fr_0.75fr]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-lime/30 bg-brand-lime/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-brand-lime [.light_&]:border-[#a8bd8b] [.light_&]:bg-[#dbe8c7] [.light_&]:text-[#395a22]">
              Rallies
            </span>
            <h1 className="font-heading mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl [.light_&]:text-[#19332e]">
              {t("title", { name: displayName, username: displayName })}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base [.light_&]:text-[#465d54]">
              {t("description")}
            </p>
          </div>

          <div className="flex justify-center md:justify-end">
            <div className="relative flex h-48 w-48 items-center justify-center rounded-full border-2 border-[#FF9F1C]/65 bg-gradient-to-br from-amber-500/20 via-sky-500/15 to-[#070D19]/70 p-4 shadow-[0_0_44px_-8px_rgba(255,159,28,0.45)] md:-my-4 sm:h-56 sm:w-56 [.light_&]:border-[#bd9852] [.light_&]:from-[#f5e8bd] [.light_&]:via-[#dbe8d3] [.light_&]:to-[#bcd6cf] [.light_&]:shadow-[0_12px_32px_-12px_rgba(56,90,67,0.3)]">
              <div className="pointer-events-none absolute inset-2 rounded-full border border-amber-300/25" />
              <MascotLottie
                variant="heroIdle"
                alt="Pingo mascot welcoming you back"
                testId="app-welcome-mascot"
                className="h-40 w-40 sm:h-48 sm:w-48"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* My Clubs (Emerald Top Accent) + Latest Announcements (Crimson Top Accent) */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card
          className={cn(
            "relative flex flex-col overflow-hidden rounded-2xl border-border bg-card p-5 pt-6",
            myClubs.length > 0 ? "lg:col-span-5" : "lg:col-span-12"
          )}
          data-testid="app-my-clubs-section"
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400" />
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="font-heading flex items-center gap-2 text-xl font-bold tracking-tight text-foreground">
                <Users className="h-5 w-5 text-emerald-500" />
                <span>{t("myClubsTitle")}</span>
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("myClubsSubtitle")}
              </p>
            </div>
            <Link
              href="/clubs"
              className={tactileButtonClasses("slate", "sm", "shrink-0 gap-1")}
            >
              <span>{t("browseClubs")}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {myClubs.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border/80 px-4 py-6 text-center">
              <MascotLottie
                variant="emptyTable"
                alt={t("myClubsTitle")}
                className="mb-2 h-20 w-20"
              />
              <p className="text-xs text-muted-foreground">
                {t("myClubsEmpty")}
              </p>
              <TactileButton
                href="/clubs"
                tone="emerald"
                size="sm"
                className="mt-3"
              >
                {t("myClubsBrowseCta")}
              </TactileButton>
            </div>
          ) : (
            <div
              className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1"
              data-testid="app-my-clubs-list"
            >
              {myClubs.map((club) => {
                const loc = [club.city, club.state, club.country]
                  .filter(Boolean)
                  .join(", ");
                const maxMembers = club.maxMembers ?? null;
                const fillPct =
                  maxMembers && maxMembers > 0
                    ? Math.min(
                        100,
                        Math.round((club.memberCount / maxMembers) * 100)
                      )
                    : null;

                return (
                  <Link
                    key={club.id}
                    href={`/clubs/${encodeURIComponent(club.slug)}`}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-muted p-3 transition-all hover:border-emerald-500/45 hover:bg-accent"
                    data-testid={`app-my-club-card-${club.slug}`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <ClubShieldCrest
                        name={club.name}
                        logoUrl={club.logoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground group-hover:text-primary">
                          {club.name}
                        </p>
                        {loc ? (
                          <p className="truncate text-xs text-muted-foreground">
                            {loc}
                          </p>
                        ) : null}
                        {fillPct !== null && maxMembers ? (
                          <div className="mt-1.5 flex items-center gap-2">
                            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-background">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-blue-500"
                                style={{ width: `${Math.max(8, fillPct)}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-medium tabular-nums text-muted-foreground">
                              {club.memberCount}/{maxMembers}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {club.myRole === "OWNER" ? (
                        <Badge className="gap-1 border-amber-400/50 bg-gradient-to-r from-amber-400 to-amber-500 text-[11px] font-bold text-slate-950 shadow-sm">
                          <Crown className="h-3 w-3" />
                          {roleLabel(club.myRole)}
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[11px]">
                          {roleLabel(club.myRole)}
                        </Badge>
                      )}
                      <span className="text-[11px] tabular-nums text-muted-foreground">
                        {tClubs("membersCount", { count: club.memberCount })}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>

        {myClubs.length > 0 ? (
        <Card
          className="relative flex flex-col overflow-hidden rounded-2xl border-border bg-card p-5 pt-6 lg:col-span-7"
          data-testid="app-club-announcements-section"
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-rose-500 via-[#E63946] to-amber-500" />
          <div className="mb-4">
            <h2 className="font-heading flex items-center gap-2 text-xl font-bold tracking-tight text-foreground">
              <Megaphone className="h-5 w-5 text-[#E63946]" />
              <span>{t("clubAnnouncementsTitle")}</span>
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t("clubAnnouncementsSubtitle")}
            </p>
          </div>

          {clubAnnouncements.length === 0 ? (
            <div
              className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border/80 px-4 py-6 text-center"
              data-testid="app-club-announcements-empty"
            >
              <MascotLottie
                variant="emptyTable"
                alt={t("clubAnnouncementsTitle")}
                className="mb-2 h-20 w-20"
              />
              <p className="text-xs text-muted-foreground">
                {t("clubAnnouncementsEmpty")}
              </p>
            </div>
          ) : (
            <div
              className="max-h-[340px] space-y-3 overflow-y-auto pr-1"
              data-testid="app-club-announcements-scroll"
            >
              {clubAnnouncements.map((item) => (
                <Link
                  key={item.id}
                  href={`/clubs/${encodeURIComponent(item.clubSlug)}?tab=announcements&announcementId=${encodeURIComponent(item.id)}`}
                  className="group block rounded-xl border border-border bg-muted p-3.5 transition-all hover:border-rose-500/45 hover:bg-accent"
                  data-testid={`app-club-announcement-card-${item.id}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant="secondary"
                      className="max-w-[70%] truncate border border-border bg-card text-xs"
                    >
                      {item.clubName}
                    </Badge>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {dateFormatter.format(new Date(item.createdAt))}
                    </span>
                  </div>
                  <h3 className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-foreground group-hover:text-primary">
                    {item.isPinned ? (
                      <Pin className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    ) : null}
                    <span className="line-clamp-1">{item.title}</span>
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {item.content}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                    {t("viewAnnouncement")}
                    <ArrowRight className="h-3 w-3 text-brand-lime transition-transform group-hover:translate-x-0.5 [.light_&]:text-brand-lime-ink" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </Card>
        ) : null}
      </section>

      {/* Preferred Area / Location Filter (Browser-persisted) */}
      <Card
        className="rounded-2xl border-border bg-card p-4 sm:p-5"
        data-testid="app-location-filter-card"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <label
              htmlFor="app-preferred-location"
              className="inline-flex items-center gap-2 text-sm font-semibold text-foreground"
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-brand-lime/30 bg-brand-lime/[0.15] text-brand-lime [.light_&]:text-brand-lime-ink">
                <MapPin className="h-3.5 w-3.5" />
              </span>
              {t("locationLabel")}
            </label>
            <p className="text-xs text-muted-foreground">
              {t("locationSavedHint")}
            </p>
          </div>

          <div className="flex w-full items-center gap-2 sm:max-w-md">
            <Input
              id="app-preferred-location"
              data-testid="app-location-input"
              value={preferredLocation}
              onChange={(e) => updatePreferredLocation(e.target.value)}
              placeholder={t("locationPlaceholder")}
            />
            {preferredLocation ? (
              <TactileButton
                type="button"
                tone="slate"
                size="sm"
                data-testid="app-location-clear"
                onClick={() => updatePreferredLocation("")}
                className="shrink-0 gap-1"
              >
                <X className="h-3.5 w-3.5" />
                {t("clearLocation")}
              </TactileButton>
            ) : null}
          </div>
        </div>
      </Card>

      {/* Events Near You — Tournament Pass / Match Ticket Cards */}
      <section className="space-y-5" data-testid="app-events-section">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t("eventsTitle")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("eventsSubtitle")}
            </p>
          </div>

          <TactileButton
            href="/events"
            tone="slate"
            size="sm"
            className="self-start sm:self-auto"
          >
            <span>{t("seeAllEvents")}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </TactileButton>
        </div>

        {visibleEvents.length === 0 ? (
          <Card className="border-dashed p-8 text-center">
            <CardContent className="flex flex-col items-center p-0">
              <MascotLottie
                variant="emptyTable"
                alt={t("eventsTitle")}
                className="mb-3 h-24 w-24"
              />
              <p className="text-sm text-muted-foreground">
                {t("eventsEmpty")}
              </p>
              <TactileButton
                href="/events"
                tone="blue"
                size="sm"
                className="mt-4"
              >
                {t("browseEvents")}
              </TactileButton>
            </CardContent>
          </Card>
        ) : (
          <div
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
            data-testid="app-events-row"
          >
            {visibleEvents.map((event) => (
              <EventPassCard
                key={event.id}
                event={event}
                locale={locale}
                testId="app-event-card"
              />
            ))}
          </div>
        )}
      </section>

      {/* Clubs to Explore — Club Pennant & Jersey Banner Cards */}
      <section className="space-y-5" data-testid="app-clubs-section">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t("clubsTitle")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("clubsSubtitle")}
            </p>
          </div>

          <TactileButton
            href="/clubs"
            tone="slate"
            size="sm"
            className="self-start sm:self-auto"
          >
            <span>{t("seeAllClubs")}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </TactileButton>
        </div>

        {visibleClubs.length === 0 ? (
          <Card className="border-dashed p-8 text-center">
            <CardContent className="flex flex-col items-center p-0">
              <MascotLottie
                variant="emptyTable"
                alt={t("clubsTitle")}
                className="mb-3 h-24 w-24"
              />
              <p className="text-sm text-muted-foreground">
                {t("clubsEmpty")}
              </p>
              <TactileButton
                href="/clubs"
                tone="blue"
                size="sm"
                className="mt-4"
              >
                {t("browseClubs")}
              </TactileButton>
            </CardContent>
          </Card>
        ) : (
          <div
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
            data-testid="app-clubs-row"
          >
            {visibleClubs.map((club) => (
              <ClubPennantCard
                key={club.id}
                club={club}
                primaryCtaLabel={tClubs("viewDetails")}
                testId="app-club-card"
              />
            ))}
          </div>
        )}
      </section>

      {/* Scoreboard Promo Card — Two-Tone Table Surface */}
      <section data-testid="app-scoreboard-section">
        <Card className="relative overflow-hidden rounded-2xl border-[#1E3354] bg-gradient-to-r from-[#0B3B60] via-[#0F1E36] to-[#4A1021] p-6 shadow-soft sm:p-8 [.light_&]:border-[#b9cbbd] [.light_&]:from-[#e1eee6] [.light_&]:via-[#edf0df] [.light_&]:to-[#f2e4d7] [.light_&]:shadow-md">
          <div className="relative z-10 grid items-center gap-6 md:grid-cols-[0.75fr_1.25fr]">
            <div className="flex justify-center">
              <div className="flex h-44 w-44 items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-4 shadow-[0_0_32px_-8px_rgba(16,185,129,0.4)] sm:h-52 sm:w-52 [.light_&]:border-[#a8c6b5] [.light_&]:bg-[#d0e5d7] [.light_&]:shadow-none">
                <MascotLottie
                  variant="emptyTable"
                  imageSrc="/mascot-5.svg"
                  fallbackImageSrc="/mascot-3.png"
                  alt="Pingo mascot with scoreboard"
                  testId="app-scoreboard-mascot"
                  className="h-36 w-36 sm:h-44 sm:w-44"
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 [.light_&]:border-emerald-700/30 [.light_&]:bg-emerald-100 [.light_&]:text-emerald-800">
                <Trophy className="h-3.5 w-3.5" />
                {t("scoreboardEyebrow")}
              </div>
              <h2 className="font-heading text-2xl font-bold tracking-tight text-white sm:text-3xl [.light_&]:text-[#19332e]">
                {t("scoreboardTitle")}
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-slate-200/85 sm:text-base [.light_&]:text-[#40594e]">
                {t("scoreboardDescription")}
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/scoreboard"
                  data-testid="app-scoreboard-link"
                  className={tactileButtonClasses("blue", "default", "gap-2")}
                >
                  <Trophy className="h-4 w-4" />
                  <span>{t("openScoreboard")}</span>
                </Link>
                <Link
                  href="/profiles/history"
                  className={tactileButtonClasses("slate", "default")}
                >
                  {t("viewHistory")}
                </Link>
              </div>
            </div>
          </div>
        </Card>
      </section>
    </div>
  );
}
