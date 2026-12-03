"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, RotateCcw, Trophy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApiBaseUrl } from "@/lib/api/config";
import type {
  LeagueDetailView,
  LeaguePlayerWithHintsView,
  TournamentBracketResponseView,
  TournamentMatchView
} from "./league-types";
import { TournamentBracketTree } from "./tournament-bracket-tree";
import { TournamentGroupsView } from "./tournament-groups-view";
import { TournamentMatchScoreModal } from "./tournament-match-score-modal";
import { TournamentSetupWizard } from "./tournament-setup-wizard";

type TournamentBracketWorkspaceProps = {
  league: LeagueDetailView;
  leaguePlayers: LeaguePlayerWithHintsView[];
  selectedSeasonId: string;
  onPlayerCreated: (player: LeaguePlayerWithHintsView) => void;
  onPublished: () => Promise<void>;
};

export function TournamentBracketWorkspace({
  league,
  leaguePlayers,
  selectedSeasonId,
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

  const categories = season?.categories ?? [];

  const [stageId, setStageId] = useState<string>(stages[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState<string>(categories[0]?.id ?? "");
  const [bracket, setBracket] = useState<TournamentBracketResponseView | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(false);
  const [showWizardOverride, setShowWizardOverride] = useState(false);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishToast, setPublishToast] = useState(false);

  useEffect(() => {
    if (stages.length > 0 && !stages.some((s) => s.id === stageId)) {
      setStageId(stages[0]!.id);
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
      {/* Stage & Category Selectors */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="grid flex-1 gap-3 sm:grid-cols-2">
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

          {/* Group Stage Standings & Matches */}
          {bracket.groups.length > 0 ? (
            <TournamentGroupsView
              bracket={bracket}
              leagueId={league.id}
              onSelectMatch={(m) => setSelectedMatchId(m.id)}
              onUpdated={(next) => setBracket(next)}
              onAdvanceKnockout={handleAdvanceKnockout}
              isAdvancing={isAdvancing}
            />
          ) : null}

          {/* Knockout Bracket Tree */}
          {bracket.knockoutMatches.length > 0 ? (
            <TournamentBracketTree
              knockoutMatches={bracket.knockoutMatches}
              thirdPlaceMatch={bracket.thirdPlaceMatch}
              canManage={bracket.canManage}
              onSelectMatch={(m) => setSelectedMatchId(m.id)}
            />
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
        onClose={() => setSelectedMatchId(null)}
        onUpdated={(next) => setBracket(next)}
      />
    </div>
  );
}
