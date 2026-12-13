"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Calendar,
  MapPin,
  Megaphone,
  Pin,
  Sparkles,
  Trophy,
  Users,
  X
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type {
  ClubAnnouncementFeedItemView,
  ListClubAnnouncementsFeedResponseView,
  MyClubMembershipSummaryView,
  MyClubMembershipsResponseView
} from "@/components/clubs/club-types";
import type { LandingClubItem, LandingEventItem } from "@/components/landing/landing-page-view";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";

const PREFERRED_LOCATION_STORAGE_KEY = "rallies:preferred-location";

type AppDashboardClientProps = {
  username: string;
  firstName?: string;
  defaultLocation: string;
  locale: string;
  initialEvents: LandingEventItem[];
  initialClubs: LandingClubItem[];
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
  location: { city: string | null; state: string | null; country: string | null },
  query: string
): boolean {
  const normalizedQuery = normalizeLocationTerm(query);
  if (!normalizedQuery) {
    return true;
  }

  const haystack = normalizeLocationTerm(
    [location.city, location.state, location.country].filter(Boolean).join(" ")
  );
  const tokens = normalizedQuery.split(/[\s,]+/).filter(Boolean);
  return tokens.every((token) => haystack.includes(token));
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
  const tLanding = useTranslations("landing");
  const getToken = useOptionalAuthToken();
  const displayName = firstName?.trim() || username;

  const [preferredLocation, setPreferredLocation] = useState(defaultLocation);
  const [clubAnnouncements, setClubAnnouncements] = useState<
    ClubAnnouncementFeedItemView[]
  >(initialClubAnnouncements);
  const [myClubs, setMyClubs] =
    useState<MyClubMembershipSummaryView[]>(initialMyClubs);

  useEffect(() => {
    let cancelled = false;
    async function loadClubData() {
      try {
        const token = await getToken();
        const headers: Record<string, string> = {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        };
        const [feedRes, membershipsRes] = await Promise.all([
          fetch(`${getApiBaseUrl()}/clubs/announcements/feed?page=1&limit=10`, {
            headers,
            cache: "no-store"
          }).catch(() => null),
          fetch(`${getApiBaseUrl()}/clubs/memberships/me`, {
            headers,
            cache: "no-store"
          }).catch(() => null)
        ]);

        if (!cancelled && feedRes?.ok) {
          const payload =
            (await feedRes.json()) as ListClubAnnouncementsFeedResponseView;
          if (Array.isArray(payload.items)) {
            setClubAnnouncements(payload.items);
          }
        }
        if (!cancelled && membershipsRes?.ok) {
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
      {/* Welcome Hero Section with Pingo */}
      <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950/60 p-6 sm:p-10">
        <div className="grid items-center gap-8 md:grid-cols-[1.2fr_0.8fr]">
          <div>
            <p className="font-semibold text-primary text-xs uppercase tracking-[0.2em]">
              Rallies
            </p>
            <h1 className="mt-3 font-bold text-foreground text-3xl tracking-tight sm:text-4xl">
              {t("title", { name: displayName, username: displayName })}
            </h1>
            <p className="mt-3 max-w-2xl text-muted-foreground leading-relaxed">
              {t("description")}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href={`/profiles/${encodeURIComponent(username)}`}
                className={cn(buttonVariants({ variant: "default" }))}
              >
                {t("viewPublicProfile")}
              </Link>
              <Link
                href="/profiles/me"
                className={cn(buttonVariants({ variant: "outline" }))}
              >
                {t("myProfile")}
              </Link>
              <Link
                href="/leagues"
                className={cn(buttonVariants({ variant: "outline" }))}
              >
                {t("browseLeagues")}
              </Link>
            </div>
          </div>

          <div className="flex justify-center md:justify-end">
            <div className="relative flex h-48 w-48 items-center justify-center rounded-full border border-sky-400/20 bg-gradient-to-br from-sky-500/15 via-emerald-500/10 to-transparent p-4 shadow-xl shadow-sky-950/40 sm:h-56 sm:w-56">
              <img
                src="/mascot-4.png"
                alt="Pingo mascot welcoming you back"
                data-testid="app-welcome-mascot"
                className="h-40 w-40 object-contain drop-shadow-xl sm:h-48 sm:w-48"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* My Clubs + Latest Announcements (2-column on desktop, stacked on mobile) */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card
          className="flex flex-col p-5 lg:col-span-5"
          data-testid="app-my-clubs-section"
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-foreground">
                <Users className="h-4 w-4 text-primary" />
                <span>{t("myClubsTitle")}</span>
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t("myClubsSubtitle")}
              </p>
            </div>
            <Link
              href="/clubs"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "h-7 shrink-0 gap-1 px-2 text-xs"
              )}
            >
              {t("myClubsBrowseCta")}
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {myClubs.length === 0 ? (
            <div
              className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border/70 px-4 py-8 text-center"
              data-testid="app-my-clubs-empty"
            >
              <p className="text-xs text-muted-foreground">{t("myClubsEmpty")}</p>
              <Link
                href="/clubs"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-3")}
              >
                {t("myClubsBrowseCta")}
              </Link>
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
                return (
                  <Link
                    key={club.id}
                    href={`/clubs/${encodeURIComponent(club.slug)}`}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-muted/15 p-3 transition-colors hover:border-primary/40 hover:bg-muted/30"
                    data-testid={`app-my-club-card-${club.slug}`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-background font-bold text-xs text-primary">
                        {club.logoUrl ? (
                          <img
                            src={club.logoUrl}
                            alt={club.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          club.name.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-sm text-foreground group-hover:text-primary">
                          {club.name}
                        </p>
                        {loc ? (
                          <p className="truncate text-xs text-muted-foreground">
                            {loc}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Badge variant="secondary" className="text-[11px]">
                        {roleLabel(club.myRole)}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground">
                        {tClubs("membersCount", { count: club.memberCount })}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>

        <Card
          className="flex flex-col p-5 lg:col-span-7"
          data-testid="app-club-announcements-section"
        >
          <div className="mb-4">
            <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-foreground">
              <Megaphone className="h-4 w-4 text-primary" />
              <span>{t("clubAnnouncementsTitle")}</span>
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t("clubAnnouncementsSubtitle")}
            </p>
          </div>

          {clubAnnouncements.length === 0 ? (
            <div
              className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border/70 px-4 py-8 text-center text-xs text-muted-foreground"
              data-testid="app-club-announcements-empty"
            >
              {t("clubAnnouncementsEmpty")}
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
                  className="group block rounded-xl border border-border/80 bg-muted/15 p-3.5 transition-colors hover:border-primary/40 hover:bg-muted/30"
                  data-testid={`app-club-announcement-card-${item.id}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary" className="max-w-[70%] truncate text-xs">
                      {item.clubName}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {dateFormatter.format(new Date(item.createdAt))}
                    </span>
                  </div>
                  <h3 className="mt-1.5 flex items-center gap-1.5 font-semibold text-sm text-foreground group-hover:text-primary">
                    {item.isPinned ? (
                      <Pin className="h-3.5 w-3.5 shrink-0 text-primary" />
                    ) : null}
                    <span className="line-clamp-1">{item.title}</span>
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                    {item.content}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary">
                    {t("viewAnnouncement")}
                    <ArrowRight className="h-3 w-3" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </section>

      {/* Preferred Area / Location Filter (Browser-persisted) */}
      <Card className="p-4 sm:p-5" data-testid="app-location-filter-card">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <label
              htmlFor="app-preferred-location"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground"
            >
              <MapPin className="h-4 w-4 text-primary" />
              {t("locationLabel")}
            </label>
            <p className="text-xs text-muted-foreground">{t("locationSavedHint")}</p>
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
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="app-location-clear"
                onClick={() => updatePreferredLocation("")}
                className="shrink-0 gap-1"
              >
                <X className="h-3.5 w-3.5" />
                {t("clearLocation")}
              </Button>
            ) : null}
          </div>
        </div>
      </Card>

      {/* Events Row */}
      <section className="space-y-4" data-testid="app-events-section">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              {t("eventsTitle")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("eventsSubtitle")}</p>
          </div>

          <Link
            href="/events"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "gap-1.5 self-start rounded-full sm:self-auto"
            )}
          >
            {t("seeAllEvents")}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {visibleEvents.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              {t("eventsEmpty")}
            </CardContent>
          </Card>
        ) : (
          <div
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
            data-testid="app-events-row"
          >
            {visibleEvents.map((event) => (
              <Link key={event.id} href="/events" className="group block">
                <Card
                  data-testid="app-event-card"
                  className="flex h-full flex-col justify-between transition-colors group-hover:border-primary/40"
                >
                  <CardHeader className="space-y-2 pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5 text-primary" />
                        {dateFormatter.format(new Date(event.startAt))}
                      </span>
                      {event.isBoosted ? (
                        <Badge className="gap-1 bg-amber-500/20 text-amber-300">
                          <Sparkles className="h-3 w-3" />
                          {tLanding("eventsPreview.boosted")}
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

      {/* Clubs Row */}
      <section className="space-y-4" data-testid="app-clubs-section">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              {t("clubsTitle")}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("clubsSubtitle")}</p>
          </div>

          <Link
            href="/clubs"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "gap-1.5 self-start rounded-full sm:self-auto"
            )}
          >
            {t("seeAllClubs")}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {visibleClubs.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              {t("clubsEmpty")}
            </CardContent>
          </Card>
        ) : (
          <div
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
            data-testid="app-clubs-row"
          >
            {visibleClubs.map((club) => (
              <Link key={club.id} href="/clubs" className="group block">
                <Card
                  data-testid="app-club-card"
                  className="flex h-full flex-col justify-between transition-colors group-hover:border-primary/40"
                >
                  <CardHeader className="space-y-2 pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="gap-1 text-xs">
                        <Users className="h-3 w-3 text-primary" />
                        {tLanding("clubsPreview.members", { count: club.memberCount ?? 0 })}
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

      {/* Scoreboard Section with Pingo */}
      <section data-testid="app-scoreboard-section">
        <Card className="overflow-hidden border-emerald-500/20 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/40 p-6 sm:p-8">
          <div className="grid items-center gap-6 md:grid-cols-[0.75fr_1.25fr]">
            <div className="flex justify-center">
              <div className="flex h-44 w-44 items-center justify-center rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-4 shadow-inner sm:h-52 sm:w-52">
                <img
                  src="/mascot-5.svg"
                  alt="Pingo mascot with scoreboard"
                  data-testid="app-scoreboard-mascot"
                  className="h-36 w-36 object-contain drop-shadow-xl sm:h-44 sm:w-44"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/mascot-3.png";
                  }}
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
                <Trophy className="h-3.5 w-3.5" />
                {t("scoreboardEyebrow")}
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {t("scoreboardTitle")}
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                {t("scoreboardDescription")}
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/scoreboard"
                  data-testid="app-scoreboard-link"
                  className={cn(buttonVariants({ variant: "default" }), "gap-2")}
                >
                  <Trophy className="h-4 w-4" />
                  {t("openScoreboard")}
                </Link>
                <Link
                  href="/profiles/history"
                  className={cn(buttonVariants({ variant: "outline" }))}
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
