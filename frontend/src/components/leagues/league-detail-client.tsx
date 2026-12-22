"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, GitMerge, Search, Settings, Trophy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { TournamentManagers } from "@/components/tournaments/tournament-managers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import { LeaguePodium } from "./league-podium";
import { LeagueStandingsTable } from "./league-standings-table";
import type {
  LeagueDetailView,
  LeaguePlayerWithHintsView,
  StandingsResponseView
} from "./league-types";
import { OrganizerResultsEditor } from "./organizer-results-editor";
import { OrganizerSetupPanel } from "./organizer-setup-panel";
import { TournamentBracketWorkspace } from "./tournament-bracket-workspace";

type LeagueDetailClientProps = {
  initialLeague: LeagueDetailView;
  initialStandings: StandingsResponseView;
};

export function LeagueDetailClient({
  initialLeague,
  initialStandings
}: LeagueDetailClientProps) {
  const t = useTranslations("leagues");
  const locale = useLocale();
  const router = useRouter();
  const getToken = useOptionalAuthToken();

  const [league, setLeague] = useState<LeagueDetailView>(initialLeague);
  const [standings, setStandings] =
    useState<StandingsResponseView>(initialStandings);
  const [activeTab, setActiveTab] = useState<
    "rankings" | "brackets" | "organizer"
  >("rankings");
  const [selectedBracketStageId, setSelectedBracketStageId] = useState<
    string | undefined
  >(undefined);

  const [seasonId, setSeasonId] = useState<string>(
    initialStandings.seasonId ??
      initialLeague.seasons.find((s) => s.isActive)?.id ??
      initialLeague.seasons[0]?.id ??
      ""
  );
  const [categoryId, setCategoryId] = useState<string>(
    initialStandings.category?.id ??
      initialLeague.seasons[0]?.categories[0]?.id ??
      ""
  );
  const [tournamentId, setTournamentId] = useState<string>(
    initialStandings.tournamentId ?? ""
  );
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [players, setPlayers] = useState<LeaguePlayerWithHintsView[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // Refresh league with client auth token if SSR ran without Clerk session (e.g. mock E2E mode)
  const refreshLeague = useCallback(async () => {
    const token = await getToken();
    if (token) {
      void fetch(`${getApiBaseUrl()}/identity/me`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store"
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((me: { id?: string } | null) => {
          if (me?.id) {
            setCurrentUserId(me.id);
          }
        })
        .catch(() => null);
    }
    const res = await fetch(
      `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.slug)}`,
      {
        headers: {
          "x-locale": locale,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        cache: "no-store"
      }
    ).catch(() => null);

    if (!res?.ok) return;
    const updated = (await res.json()) as LeagueDetailView;
    setLeague(updated);

    if (updated.canManage) {
      const playersRes = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(updated.id)}/players`,
        {
          headers: {
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          cache: "no-store"
        }
      ).catch(() => null);
      if (playersRes?.ok) {
        const playersPayload = (await playersRes.json()) as {
          items: LeaguePlayerWithHintsView[];
        };
        setPlayers(playersPayload.items ?? []);
      }
    }
  }, [getToken, league.slug, locale]);

  useEffect(() => {
    void refreshLeague();
  }, [refreshLeague]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const activeSeason = useMemo(
    () =>
      league.seasons.find((s) => s.id === seasonId) ??
      league.seasons.find((s) => s.isActive) ??
      league.seasons[0] ??
      null,
    [league.seasons, seasonId]
  );

  const seasonCategories = useMemo(
    () => activeSeason?.categories ?? [],
    [activeSeason]
  );

  const seasonStages = useMemo(
    () =>
      league.stages.filter(
        (st) => (!activeSeason || st.seasonId === activeSeason.id) && st.status !== "CANCELLED"
      ),
    [league.stages, activeSeason]
  );

  const activeStage = useMemo(
    () =>
      tournamentId
        ? (seasonStages.find((st) => st.id === tournamentId) ?? null)
        : null,
    [seasonStages, tournamentId]
  );

  const fetchStandings = useCallback(async () => {
    if (!seasonId || !categoryId) return;
    const token = await getToken();
    const params = new URLSearchParams();
    params.set("seasonId", seasonId);
    params.set("categoryId", categoryId);
    if (tournamentId) params.set("tournamentId", tournamentId);
    if (debouncedSearch) params.set("search", debouncedSearch);

    const res = await fetch(
      `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.slug)}/standings?${params.toString()}`,
      {
        headers: {
          "x-locale": locale,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        cache: "no-store"
      }
    ).catch(() => null);

    if (!res?.ok) return;
    const payload = (await res.json()) as StandingsResponseView;
    setStandings(payload);
  }, [
    categoryId,
    debouncedSearch,
    getToken,
    league.slug,
    locale,
    seasonId,
    tournamentId
  ]);

  useEffect(() => {
    void fetchStandings();
  }, [fetchStandings]);

  const handleSeasonChange = (nextSeasonId: string) => {
    setSeasonId(nextSeasonId);
    setTournamentId("");
    const nextSeason = league.seasons.find((s) => s.id === nextSeasonId);
    setCategoryId(nextSeason?.categories[0]?.id ?? "");
  };

  const activeCategory = useMemo(
    () => seasonCategories.find((c) => c.id === categoryId) ?? standings.category,
    [seasonCategories, categoryId, standings.category]
  );

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/leagues"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          data-testid="back-to-leagues-link"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{t("backToLeagues")}</span>
        </Link>
      </div>

      {/* League Header */}
      <Card className="p-6 sm:p-8" data-testid="league-detail-header">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            {league.logoUrl ? (
              <img
                src={league.logoUrl}
                alt={league.name}
                className="h-14 w-14 shrink-0 rounded-xl border border-border object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                <Trophy className="h-7 w-7" />
              </div>
            )}

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-bold text-foreground text-2xl sm:text-3xl tracking-tight">
                  {league.name}
                </h1>
                <Badge
                  variant={
                    league.visibility === "PUBLIC" ? "secondary" : "outline"
                  }
                >
                  {league.visibility === "PUBLIC"
                    ? t("visibilityPublic")
                    : t("visibilityPrivate")}
                </Badge>
              </div>
              {league.description ? (
                <p className="max-w-3xl text-sm text-muted-foreground leading-relaxed">
                  {league.description}
                </p>
              ) : null}
            </div>
          </div>

          {league.canManage && <TournamentManagers key={league.id} scope="league" resourceId={league.id} />}
          {league.canManage ||
          league.stages.some((s) => s.mode === "MANAGED_BRACKET") ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={activeTab === "rankings" ? "default" : "outline"}
                onClick={() => setActiveTab("rankings")}
                data-testid="league-tab-rankings"
              >
                <Trophy className="h-4 w-4 mr-1.5" />
                {t("tabRankings")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={activeTab === "brackets" ? "default" : "outline"}
                onClick={() => setActiveTab("brackets")}
                data-testid="league-tab-brackets"
              >
                <GitMerge className="h-4 w-4 mr-1.5" />
                {t("tabBrackets")}
              </Button>
              {league.canManage ? (
                <Button
                  type="button"
                  size="sm"
                  variant={activeTab === "organizer" ? "default" : "outline"}
                  onClick={() => setActiveTab("organizer")}
                  data-testid="league-tab-organizer"
                >
                  <Settings className="h-4 w-4 mr-1.5" />
                  {t("tabOrganizer")}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      </Card>

      {activeTab === "rankings" ? (
        <div className="space-y-6">
          {/* Dynamic Filter Bar */}
          <Card className="p-4 sm:p-5" data-testid="league-filter-bar">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("seasonLabel")}
                </span>
                <select
                  value={seasonId}
                  onChange={(e) => handleSeasonChange(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  data-testid="filter-season-select"
                >
                  {league.seasons.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("stageLabel")}
                </span>
                <select
                  value={tournamentId}
                  onChange={(e) => setTournamentId(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  data-testid="filter-stage-select"
                >
                  <option value="">{t("overallSeasonOption")}</option>
                  {seasonStages.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("categoryLabel")}
                </span>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  data-testid="filter-category-select"
                >
                  {seasonCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} (
                      {cat.matchFormat === "DOUBLES"
                        ? t("formatDoubles")
                        : t("formatSingles")}
                      )
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("playerSearchLabel")}
                </span>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder={t("playerSearchPlaceholder")}
                    className="pl-9"
                    data-testid="filter-player-search-input"
                  />
                </div>
              </label>
            </div>
          </Card>

          <LeaguePodium
            podium={standings.podium}
            category={activeCategory ?? null}
            entryStatus={standings.entryStatus}
            leagueName={league.name}
            seasonName={activeSeason?.name ?? standings.seasonName}
            stageName={activeStage?.name ?? null}
            stageDate={activeStage?.startsAt ?? null}
            stageLocation={activeStage?.location ?? null}
            sharePath={`/leagues/${encodeURIComponent(league.slug)}`}
          />

          <LeagueStandingsTable
            viewMode={standings.viewMode}
            stages={standings.stages}
            rows={standings.rows}
            hasSearchQuery={Boolean(debouncedSearch)}
            currentUserId={currentUserId}
          />
        </div>
      ) : activeTab === "brackets" ? (
        <TournamentBracketWorkspace
          league={league}
          leaguePlayers={players}
          selectedSeasonId={seasonId}
          initialStageId={selectedBracketStageId}
          onPlayerCreated={(player) =>
            setPlayers((prev) => [...prev, player])
          }
          onPublished={async () => {
            await refreshLeague();
            await fetchStandings();
          }}
        />
      ) : (
        <div className="space-y-6">
          <OrganizerSetupPanel
            league={league}
            players={players}
            selectedSeasonId={seasonId}
            resultsEditor={({ open, onToggle }) => (
              <OrganizerResultsEditor
                league={league}
                players={players}
                selectedSeasonId={seasonId}
                open={open}
                onToggleOpen={onToggle}
                onPlayerCreated={(player) =>
                  setPlayers((prev) => [...prev, player])
                }
                onPublished={async () => {
                  await refreshLeague();
                  await fetchStandings();
                }}
              />
            )}
            onSelectSeason={(id) => setSeasonId(id)}
            onOpenStageBrackets={(stageId) => {
              setSelectedBracketStageId(stageId);
              setActiveTab("brackets");
            }}
            onLeagueDeleted={() => router.push("/leagues")}
            onRefreshLeague={async () => {
              await refreshLeague();
              await fetchStandings();
            }}
          />
        </div>
      )}
    </div>
  );
}
