"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  GitMerge,
  LayoutGrid,
  RotateCcw,
  Search,
  Trophy,
  Users,
  X
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import type {
  LeagueDetailView,
  LeaguePlayerWithHintsView,
  TournamentBracketResponseView,
  TournamentMatchView,
  TournamentStageView
} from "./league-types";

function getLatestStageId(stageList: TournamentStageView[]): string {
  if (stageList.length === 0) return "";
  let best = stageList[stageList.length - 1]!;
  let bestTime = best.createdAt ? Date.parse(best.createdAt) : Number.NaN;
  for (const s of stageList) {
    const t = s.createdAt ? Date.parse(s.createdAt) : Number.NaN;
    if (!Number.isNaN(t) && (Number.isNaN(bestTime) || t > bestTime)) {
      best = s;
      bestTime = t;
    }
  }
  return best.id;
}
import { TournamentStandingsView } from "@/components/tournaments/tournament-standings-view";
import { TournamentBracketTree } from "./tournament-bracket-tree";
import { TournamentCompetitorsView } from "./tournament-competitors-view";
import { TournamentGroupsView } from "./tournament-groups-view";
import { TournamentMatchScoreModal } from "./tournament-match-score-modal";
import { TournamentSetupWizard } from "./tournament-setup-wizard";

type TournamentBracketWorkspaceProps = {
  league: LeagueDetailView;
  leaguePlayers: LeaguePlayerWithHintsView[];
  selectedSeasonId: string;
  initialStageId?: string | undefined;
  onPlayerCreated: (player: LeaguePlayerWithHintsView) => void;
  onPublished: () => Promise<void>;
};

export function TournamentBracketWorkspace({
  league,
  leaguePlayers,
  selectedSeasonId,
  initialStageId,
  onPlayerCreated,
  onPublished
}: TournamentBracketWorkspaceProps) {
  const t = useTranslations("leagues.bracket");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();

  const season = useMemo(
    () =>
      league.seasons.find((s) => s.id === selectedSeasonId) ??
      league.seasons[0] ??
      null,
    [league.seasons, selectedSeasonId]
  );

  const stages = useMemo(() => {
    const filtered = league.stages.filter(
      (s) => !season || s.seasonId === season.id
    );
    const managed = filtered.filter((s) => s.mode === "MANAGED_BRACKET");
    return managed.length > 0 ? managed : filtered;
  }, [league.stages, season]);

  const categories = useMemo(
    () =>
      [...(season?.categories ?? [])].sort((a, b) =>
        a.code.localeCompare(b.code, "en", { sensitivity: "base" }) || a.id.localeCompare(b.id)
      ),
    [locale, season?.categories]
  );

  const [stageId, setStageId] = useState<string>(() =>
    initialStageId && stages.some((s) => s.id === initialStageId)
      ? initialStageId
      : getLatestStageId(stages)
  );
  const [categoryId, setCategoryId] = useState<string>(categories[0]?.id ?? "");
  const [categoryUrlReady, setCategoryUrlReady] = useState(false);
  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;

  useEffect(() => {
    const readCategory = () => {
      const requested = new URL(window.location.href).searchParams.get("category");
      setCategoryId(categoriesRef.current.find((category) => category.id === requested)?.id ?? categoriesRef.current[0]?.id ?? "");
      setCategoryUrlReady(true);
    };
    readCategory();
    window.addEventListener("popstate", readCategory);
    return () => window.removeEventListener("popstate", readCategory);
  }, [league.id]);

  useEffect(() => {
    if (!categoryUrlReady) return;
    const url = new URL(window.location.href);
    if (categoryId) url.searchParams.set("category", categoryId);
    else url.searchParams.delete("category");
    window.history.replaceState(window.history.state, "", url);
  }, [categoryId, categoryUrlReady]);
  const [bracket, setBracket] = useState<TournamentBracketResponseView | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(false);
  const [showWizardOverride, setShowWizardOverride] = useState(false);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishToast, setPublishToast] = useState(false);
  const [athleteSearch, setAthleteSearch] = useState("");
  const [activeViewTab, setActiveViewTab] = useState<
    "standings" | "groups" | "knockout" | "competitors"
  >("groups");
  const prevSyncedEntryIdRef = useRef<string | null>(null);
  const prevHadDrawRef = useRef<boolean>(false);
  const prevHasFinalStandingsRef = useRef<boolean>(false);

  useEffect(() => {
    if (initialStageId && stages.some((s) => s.id === initialStageId)) {
      setStageId(initialStageId);
      setShowWizardOverride(false);
    }
  }, [initialStageId, stages]);

  useEffect(() => {
    if (stages.length > 0 && !stages.some((s) => s.id === stageId)) {
      setStageId(getLatestStageId(stages));
    }
  }, [stages, stageId]);

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.id === categoryId)) {
      setCategoryId(categories[0]!.id);
    }
  }, [categories, categoryId]);

  const loadBracket = useCallback(async () => {
    if (!stageId || !categoryId) {
      setBracket(null);
      return;
    }
    setIsLoading(true);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.slug)}/stages/${encodeURIComponent(stageId)}/categories/${encodeURIComponent(categoryId)}/bracket`,
        {
          headers: {
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          cache: "no-store"
        }
      );
      if (res.ok) {
        setBracket((await res.json()) as TournamentBracketResponseView);
      }
    } finally {
      setIsLoading(false);
    }
  }, [categoryId, getToken, league.slug, locale, stageId]);

  useEffect(() => {
    void loadBracket();
  }, [loadBracket]);

  const hasFinalStandings = Boolean(
    bracket &&
      bracket.placementPreview.length > 0 &&
      bracket.config.publishedAt
  );

  useEffect(() => {
    if (!bracket) return;
    const entryId = bracket.config.entryId;
    const hasGroups = bracket.groups.length > 0;
    const hasKnockout =
      bracket.knockoutMatches.length > 0 || bracket.thirdPlaceMatch !== null;
    const hasBracketDraw = hasGroups || hasKnockout;

    if (
      prevSyncedEntryIdRef.current !== entryId ||
      (!prevHadDrawRef.current && hasBracketDraw) ||
      (!prevHasFinalStandingsRef.current && hasFinalStandings)
    ) {
      setActiveViewTab(
        hasFinalStandings
          ? "standings"
          : hasGroups
            ? "groups"
            : hasKnockout
              ? "knockout"
              : "competitors"
      );
    }
    prevSyncedEntryIdRef.current = entryId;
    prevHadDrawRef.current = hasBracketDraw;
    prevHasFinalStandingsRef.current = hasFinalStandings;
  }, [bracket, hasFinalStandings]);

  const activeMatch: TournamentMatchView | null = useMemo(() => {
    if (!selectedMatchId || !bracket) return null;
    const allMatches: TournamentMatchView[] = [
      ...bracket.groups.flatMap((g) => g.matches),
      ...bracket.knockoutMatches,
      ...(bracket.thirdPlaceMatch ? [bracket.thirdPlaceMatch] : [])
    ];
    return allMatches.find((m) => m.id === selectedMatchId) ?? null;
  }, [bracket, selectedMatchId]);

  const handleAdvanceKnockout = async () => {
    if (!bracket) return;
    setIsAdvancing(true);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/stages/${encodeURIComponent(bracket.stage.id)}/categories/${encodeURIComponent(bracket.category.id)}/bracket/advance-knockout`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({})
        }
      );
      if (res.ok) {
        setBracket((await res.json()) as TournamentBracketResponseView);
        setActiveViewTab("knockout");
      }
    } finally {
      setIsAdvancing(false);
    }
  };

  const handlePublishToStandings = async () => {
    if (!bracket) return;
    setIsPublishing(true);
    setPublishToast(false);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/stages/${encodeURIComponent(bracket.stage.id)}/categories/${encodeURIComponent(bracket.category.id)}/bracket/publish`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({})
        }
      );
      if (res.ok) {
        setBracket((await res.json()) as TournamentBracketResponseView);
        setPublishToast(true);
        await onPublished();
      }
    } finally {
      setIsPublishing(false);
    }
  };

  if (stages.length === 0 || categories.length === 0) {
    return (
      <Card className="p-6 text-sm text-muted-foreground">
        {t("noManagedStages")}
      </Card>
    );
  }

  return (
    <div className="space-y-6" data-testid="tournament-bracket-workspace">
      {/* Stage, Category Selectors & Athlete Search */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="grid flex-1 gap-3 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("selectStageLabel")}
              </span>
              <select
                value={stageId}
                onChange={(e) => {
                  setStageId(e.target.value);
                  setShowWizardOverride(false);
                }}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                data-testid="bracket-stage-select"
              >
                {stages.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("selectCategoryLabel")}
              </span>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setShowWizardOverride(false);
                }}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                data-testid="bracket-category-select"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} ({cat.code})
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("searchAthleteLabel")}
              </span>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={athleteSearch}
                  onChange={(e) => setAthleteSearch(e.target.value)}
                  placeholder={t("searchAthletePlaceholder")}
                  className="h-10 pl-9 pr-8"
                  data-testid="bracket-athlete-search-input"
                />
                {athleteSearch ? (
                  <button
                    type="button"
                    aria-label={t("clearSearchAria")}
                    onClick={() => setAthleteSearch("")}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            </label>
          </div>

          {bracket?.canManage && bracket.config.engineStatus !== "SETUP" ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setShowWizardOverride((prev) => !prev)}
              className="gap-1.5"
              data-testid="bracket-reconfigure-toggle"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t("reconfigureCta")}</span>
            </Button>
          ) : null}
        </div>
      </Card>

      {isLoading && !bracket ? (
        <div className="h-40 animate-pulse rounded-xl bg-muted/30" />
      ) : bracket ? (
        <>
          {/* One-Click Publish Banner */}
          {bracket.readyToPublish ? (
            <Card
              className="border-emerald-500/40 bg-gradient-to-br from-emerald-500/10 via-card to-primary/5 p-5 space-y-4"
              data-testid="publish-bracket-banner"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-5 w-5 text-amber-400" />
                    <h3 className="font-semibold text-foreground text-base">
                      {t("publishBannerTitle")}
                    </h3>
                    {bracket.config.publishedAt || publishToast ? (
                      <Badge
                        variant="success"
                        data-testid="publish-bracket-badge"
                      >
                        {t("publishedBadge")}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t("publishBannerSubtitle")}
                  </p>
                </div>

                {bracket.canManage ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={isPublishing}
                    onClick={() => void handlePublishToStandings()}
                    className="gap-1.5"
                    data-testid="publish-bracket-btn"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {isPublishing
                        ? t("publishingStandings")
                        : t("publishToStandingsCta")}
                    </span>
                  </Button>
                ) : null}
              </div>

              {bracket.placementPreview.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {bracket.placementPreview.map((item) => (
                    <Badge
                      key={item.leaguePlayerId}
                      variant="outline"
                      className="px-2.5 py-1 text-xs"
                    >
                      #{item.placement} {item.displayName}
                      {item.partnerDisplayName
                        ? ` / ${item.partnerDisplayName}`
                        : ""}{" "}
                      · +{item.pointsAwarded} pts
                    </Badge>
                  ))}
                </div>
              ) : null}
            </Card>
          ) : null}

          {/* Setup Wizard (when SETUP or Reconfigure toggled by organizer) */}
          {bracket.canManage &&
          (bracket.config.engineStatus === "SETUP" || showWizardOverride) ? (
            <TournamentSetupWizard
              bracket={bracket}
              leagueId={league.id}
              leaguePlayers={leaguePlayers}
              onUpdated={(next) => {
                setBracket(next);
                if (next.config.engineStatus !== "SETUP") {
                  setShowWizardOverride(false);
                }
              }}
              onPlayerCreated={onPlayerCreated}
            />
          ) : null}

          {/* Navigation Tabs & Active Stage Views */}
          {bracket.config.engineStatus !== "SETUP" && !showWizardOverride ? (
            <div className="space-y-6">
              <div className="flex flex-wrap gap-2 border-b border-border/80 pb-3">
                {hasFinalStandings ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={
                      activeViewTab === "standings" ? "default" : "outline"
                    }
                    onClick={() => setActiveViewTab("standings")}
                    className="gap-1.5"
                    data-testid="bracket-subtab-standings"
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    <span>{t("tabFinalStandings")}</span>
                    <Badge
                      variant="secondary"
                      className="ml-0.5 h-4 px-1.5 text-[10px]"
                    >
                      {bracket.placementPreview.length}
                    </Badge>
                  </Button>
                ) : null}

                <Button
                  type="button"
                  size="sm"
                  variant={activeViewTab === "groups" ? "default" : "outline"}
                  onClick={() => setActiveViewTab("groups")}
                  className="gap-1.5"
                  data-testid="bracket-subtab-groups"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span>{t("tabGroupStage")}</span>
                  <Badge variant="secondary" className="ml-0.5 h-4 px-1.5 text-[10px]">
                    {bracket.groups.length}
                  </Badge>
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant={activeViewTab === "knockout" ? "default" : "outline"}
                  onClick={() => setActiveViewTab("knockout")}
                  className="gap-1.5"
                  data-testid="bracket-subtab-knockout"
                >
                  <GitMerge className="h-3.5 w-3.5" />
                  <span>{t("tabKnockoutBracket")}</span>
                  <Badge variant="secondary" className="ml-0.5 h-4 px-1.5 text-[10px]">
                    {bracket.knockoutMatches.length +
                      (bracket.thirdPlaceMatch ? 1 : 0)}
                  </Badge>
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant={
                    activeViewTab === "competitors" ? "default" : "outline"
                  }
                  onClick={() => setActiveViewTab("competitors")}
                  className="gap-1.5"
                  data-testid="bracket-subtab-competitors"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>{t("tabCompetitors")}</span>
                  <Badge variant="secondary" className="ml-0.5 h-4 px-1.5 text-[10px]">
                    {bracket.participants.length}
                  </Badge>
                </Button>
              </div>

              {activeViewTab === "standings" && hasFinalStandings ? (
                <TournamentStandingsView
                  placementPreview={bracket.placementPreview}
                  participants={bracket.participants}
                  hasThirdPlaceMatch={bracket.config.hasThirdPlaceMatch}
                  format={bracket.config.format}
                  searchQuery={athleteSearch}
                  showPoints
                  tournamentName={`${league.name} · ${bracket.stage.name}`}
                  categoryName={bracket.category.name}
                  location={bracket.stage.location}
                  startsAt={bracket.stage.startsAt}
                  sharePath={`/leagues/${encodeURIComponent(league.slug)}`}
                />
              ) : null}

              {activeViewTab === "groups" ? (
                bracket.groups.length > 0 ? (
                  <TournamentGroupsView
                    bracket={bracket}
                    leagueId={league.id}
                    searchQuery={athleteSearch}
                    onSelectMatch={(m) => setSelectedMatchId(m.id)}
                    onUpdated={(next) => setBracket(next)}
                    onAdvanceKnockout={handleAdvanceKnockout}
                    isAdvancing={isAdvancing}
                  />
                ) : (
                  <Card className="p-6 text-center text-sm text-muted-foreground">
                    {t("noGroupsForFormat")}
                  </Card>
                )
              ) : null}

              {activeViewTab === "knockout" ? (
                bracket.knockoutMatches.length > 0 || bracket.thirdPlaceMatch ? (
                  <TournamentBracketTree
                    knockoutMatches={bracket.knockoutMatches}
                    thirdPlaceMatch={bracket.thirdPlaceMatch}
                    canManage={bracket.canManage}
                    isProjected={Boolean(bracket.isKnockoutProjected)}
                    groups={bracket.groups}
                    canAdvanceKnockout={Boolean(
                      bracket.canManage &&
                        bracket.config.format === "GROUPS_AND_KNOCKOUT" &&
                        bracket.allGroupMatchesCompleted &&
                        !bracket.hasUnresolvedGroupTies &&
                        (bracket.knockoutMatches.length === 0 ||
                          bracket.isKnockoutProjected)
                    )}
                    isAdvancingKnockout={isAdvancing}
                    onAdvanceKnockout={handleAdvanceKnockout}
                    searchQuery={athleteSearch}
                    onSelectMatch={(m) => setSelectedMatchId(m.id)}
                    placementPreview={bracket.placementPreview}
                    participants={bracket.participants}
                    isFinished={Boolean(
                      bracket.config.publishedAt || bracket.readyToPublish
                    )}
                  />
                ) : (
                  <Card className="flex flex-wrap items-center justify-between gap-3 p-6 text-sm text-muted-foreground">
                    <span>
                      {bracket.config.format === "ROUND_ROBIN_ONLY"
                        ? t("noKnockoutForFormat")
                        : t("noKnockoutYet")}
                    </span>
                    {bracket.canManage &&
                    bracket.config.format === "GROUPS_AND_KNOCKOUT" &&
                    bracket.allGroupMatchesCompleted &&
                    !bracket.hasUnresolvedGroupTies ? (
                      <Button
                        type="button"
                        size="sm"
                        disabled={isAdvancing}
                        onClick={() => void handleAdvanceKnockout()}
                        className="gap-1.5"
                      >
                        <span>
                          {isAdvancing
                            ? t("advancingKnockout")
                            : t("advanceKnockoutCta")}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                  </Card>
                )
              ) : null}

              {activeViewTab === "competitors" ? (
                <TournamentCompetitorsView
                  bracket={bracket}
                  searchQuery={athleteSearch}
                />
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}

      <TournamentMatchScoreModal
        leagueId={league.id}
        stageId={bracket?.stage.id ?? stageId}
        categoryId={bracket?.category.id ?? categoryId}
        matchFormat={bracket?.category.matchFormat ?? "SINGLES"}
        match={activeMatch}
        participants={bracket?.participants ?? []}
        tournamentStartsAt={bracket?.stage.startsAt}
        onClose={() => setSelectedMatchId(null)}
        onUpdated={(next) => setBracket(next)}
      />
    </div>
  );
}
