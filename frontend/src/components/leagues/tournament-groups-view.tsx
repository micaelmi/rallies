"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Radio,
  Shuffle
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApiBaseUrl } from "@/lib/api/config";
import { formatMatchScheduleLabel } from "@/lib/date-format";
import { cn } from "@/lib/utils";
import type {
  BracketEngineView,
  TournamentBracketResponseView,
  TournamentGroupView,
  TournamentMatchView
} from "./league-types";
import { matchesAthleteQuery } from "./tournament-search-utils";

type TournamentGroupsViewProps<T extends BracketEngineView = TournamentBracketResponseView> = {
  bracket: T;
  leagueId: string;
  bracketBaseUrlOverride?: string | undefined;
  searchQuery?: string | undefined;
  onSelectMatch: (match: TournamentMatchView) => void;
  onUpdated: (next: T) => void;
  onAdvanceKnockout: () => Promise<void>;
  isAdvancing: boolean;
};

function GroupCard<T extends BracketEngineView = TournamentBracketResponseView>({
  group,
  bracket,
  leagueId,
  bracketBaseUrlOverride,
  searchQuery,
  onSelectMatch,
  onUpdated
}: {
  group: TournamentGroupView;
  bracket: T;
  leagueId: string;
  bracketBaseUrlOverride?: string | undefined;
  searchQuery?: string | undefined;
  onSelectMatch: (match: TournamentMatchView) => void;
  onUpdated: (next: T) => void;
}) {
  const t = useTranslations("leagues.bracket");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();

  const hasDeadlock = group.standings.some((row) => row.hasUnresolvedTie);
  const [tiebreakOrder, setTiebreakOrder] = useState<string[]>(() =>
    group.standings.map((r) => r.participantId)
  );
  const [isSavingTiebreak, setIsSavingTiebreak] = useState(false);
  const [isMatchesOpen, setIsMatchesOpen] = useState(false);

  const trimmedSearch = searchQuery?.trim() ?? "";
  const totalMatches = group.matches.length;
  const completedMatches = group.matches.filter(
    (m) => m.status === "COMPLETED" || m.status === "WALKOVER"
  ).length;
  const isGroupCompleted = totalMatches > 0 && completedMatches === totalMatches;

  useEffect(() => {
    setTiebreakOrder(group.standings.map((r) => r.participantId));
  }, [group.standings]);

  const moveRow = (idx: number, delta: -1 | 1) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= tiebreakOrder.length) return;
    setTiebreakOrder((prev) => {
      const next = prev.slice();
      const tmp = next[idx]!;
      next[idx] = next[targetIdx]!;
      next[targetIdx] = tmp;
      return next;
    });
  };

  const handleSaveTiebreak = async () => {
    setIsSavingTiebreak(true);
    try {
      const token = await getToken();
      const bracketRoot =
        bracketBaseUrlOverride ??
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(leagueId)}/stages/${encodeURIComponent(bracket.stage?.id ?? bracket.tournament?.id ?? "")}/categories/${encodeURIComponent(bracket.category.id)}/bracket`;
      const res = await fetch(
        `${bracketRoot}/groups/${encodeURIComponent(group.id)}/tiebreak`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ orderedParticipantIds: tiebreakOrder })
        }
      );
      if (res.ok) {
        onUpdated((await res.json()) as T);
      }
    } finally {
      setIsSavingTiebreak(false);
    }
  };

  const isCategoryFinished = Boolean(
    bracket.readyToPublish || bracket.config.publishedAt
  );
  const podiumIds = (() => {
    if (!isCategoryFinished || !bracket.placementPreview.length) {
      return { championId: null as string | null, runnerUpId: null as string | null };
    }
    const p1Item = bracket.placementPreview.find((p) => p.placement === 1);
    const p2Item = bracket.placementPreview.find((p) => p.placement === 2);
    const findPid = (item: (typeof bracket.placementPreview)[number] | undefined) =>
      item
        ? (bracket.participants.find(
            (p) =>
              p.leaguePlayerId === item.leaguePlayerId &&
              (p.partnerPlayerId ?? null) === (item.partnerPlayerId ?? null)
          )?.id ?? null)
        : null;
    return { championId: findPid(p1Item), runnerUpId: findPid(p2Item) };
  })();

  const advancingPerGroup =
    bracket.config.format === "GROUPS_AND_KNOCKOUT"
      ? (bracket.config.advancingPerGroup ?? 2)
      : 0;

  return (
    <Card
      className={cn(
        "space-y-4 bg-card p-4 transition-colors sm:p-5",
        isGroupCompleted &&
          "border-t-2 border-emerald-500/60 border-t-emerald-400 ring-1 ring-emerald-500/25"
      )}
      data-testid={`bracket-group-card-${group.displayOrder}`}
      data-completed={isGroupCompleted ? "true" : "false"}
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-semibold text-base text-foreground">{group.name}</h4>
        <div className="flex items-center gap-1.5">
          {isGroupCompleted ? (
            <Badge
              variant="success"
              className="gap-1 text-[10px]"
              data-testid={`group-completed-badge-${group.displayOrder}`}
            >
              <CheckCircle2 className="h-3 w-3" />
              {t("groupCompletedBadge")}
            </Badge>
          ) : null}
          <Badge variant="outline">{group.participants.length}</Badge>
        </div>
      </div>

      {/* Group Standings Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border/80 text-muted-foreground">
              <th className="py-1.5 text-left pr-2">#</th>
              <th className="py-1.5 text-left">{t("playerCol")}</th>
              <th className="py-1.5 text-right px-1.5">{t("colPlayed")}</th>
              <th className="py-1.5 text-right px-1.5">{t("colWins")}</th>
              <th className="py-1.5 text-right px-1.5">{t("colLosses")}</th>
              <th className="py-1.5 text-right px-1.5">{t("colSets")}</th>
              <th className="py-1.5 text-right pl-1.5">{t("colPts")}</th>
            </tr>
          </thead>
          <tbody>
            {group.standings.map((row, idx) => {
              const isCutoffRow =
                advancingPerGroup > 0 && idx + 1 === advancingPerGroup;
              const isSearchMatch = Boolean(
                trimmedSearch &&
                  matchesAthleteQuery(
                    trimmedSearch,
                    row.displayName,
                    row.partnerDisplayName
                  )
              );
              return (
                <tr
                  key={row.participantId}
                  data-testid={`group-standing-row-${row.leaguePlayerId}`}
                  className={cn(
                    "border-b border-border/40",
                    isCutoffRow && "border-b-2 border-b-emerald-500/70",
                    row.advances && "bg-emerald-500/5",
                    isSearchMatch && "bg-primary/15 ring-1 ring-inset ring-primary/40"
                  )}
                >
                  <td className="py-2 pr-2 font-semibold tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <span>{row.rank}</span>
                      {row.advances ? (
                        <Badge
                          variant="success"
                          className="h-4 px-1 text-[10px]"
                        >
                          {t("qualifiesBadge")}
                        </Badge>
                      ) : null}
                    </span>
                  </td>
                  <td className="py-2 font-medium text-foreground">
                    <span>
                      {row.displayName}
                      {row.partnerDisplayName
                        ? ` / ${row.partnerDisplayName}`
                        : ""}
                    </span>
                  </td>
                  <td className="py-2 text-right px-1.5 tabular-nums text-muted-foreground">
                    {row.matchesPlayed}
                  </td>
                  <td className="py-2 text-right px-1.5 tabular-nums">
                    {row.wins}
                  </td>
                  <td className="py-2 text-right px-1.5 tabular-nums text-muted-foreground">
                    {row.losses}
                  </td>
                  <td className="py-2 text-right px-1.5 tabular-nums text-muted-foreground">
                    {row.setsWon}-{row.setsLost}
                  </td>
                  <td className="py-2 text-right pl-1.5 font-bold tabular-nums text-primary">
                    {row.matchPoints}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Unresolved Mathematical Deadlock Editor */}
      {bracket.canManage && hasDeadlock ? (
        <div
          className="space-y-2 rounded-lg border border-amber-500/50 bg-muted p-3 text-xs"
          data-testid={`group-tiebreak-alert-${group.id}`}
        >
          <div className="flex items-center gap-1.5 font-medium text-amber-200">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{t("unresolvedTieAlert")}</span>
          </div>
          <div className="space-y-1">
            {tiebreakOrder.map((pid, idx) => {
              const row = group.standings.find((r) => r.participantId === pid);
              return (
                <div
                  key={pid}
                  className="flex items-center justify-between rounded bg-card px-2 py-1"
                >
                  <span>
                    #{idx + 1} · {row?.displayName ?? pid}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveRow(idx, -1)}
                      className="rounded p-0.5 hover:bg-muted disabled:opacity-40"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === tiebreakOrder.length - 1}
                      onClick={() => moveRow(idx, 1)}
                      className="rounded p-0.5 hover:bg-muted disabled:opacity-40"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isSavingTiebreak}
            onClick={() => void handleSaveTiebreak()}
            data-testid={`save-tiebreak-btn-${group.id}`}
          >
            {t("saveTiebreakCta")}
          </Button>
        </div>
      ) : null}

      {/* Collapsible Group Matches (default collapsed, inspired by CBTM Live) */}
      {totalMatches > 0 ? (
        <div className="border-t border-border/60 pt-2">
          <button
            type="button"
            onClick={() => setIsMatchesOpen((prev) => !prev)}
            aria-expanded={isMatchesOpen}
            data-testid={`toggle-group-matches-${group.displayOrder}`}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-primary hover:bg-muted/40 transition-colors"
          >
            <span className="inline-flex items-center gap-1.5">
              {isMatchesOpen ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              <span>
                {t("groupMatchesToggle", {
                  completed: completedMatches,
                  total: totalMatches
                })}
              </span>
            </span>
            <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
              {completedMatches}/{totalMatches}
            </span>
          </button>

          {isMatchesOpen ? (
            <div className="mt-2 space-y-1.5">
              {group.matches.map((m) => {
                const clickable = bracket.canManage;
                const isCompleted =
                  m.status === "COMPLETED" || m.status === "WALKOVER";
                const p1Won = m.winnerId && m.winnerId === m.player1Id;
                const p2Won = m.winnerId && m.winnerId === m.player2Id;
                const p1IsChamp =
                  Boolean(podiumIds.championId) &&
                  m.player1Id === podiumIds.championId;
                const p2IsChamp =
                  Boolean(podiumIds.championId) &&
                  m.player2Id === podiumIds.championId;
                const p1IsRunnerUp =
                  Boolean(podiumIds.runnerUpId) &&
                  m.player1Id === podiumIds.runnerUpId;
                const p2IsRunnerUp =
                  Boolean(podiumIds.runnerUpId) &&
                  m.player2Id === podiumIds.runnerUpId;
                const isMatchHit = Boolean(
                  trimmedSearch &&
                    matchesAthleteQuery(trimmedSearch, m.player1Name, m.player2Name)
                );
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!clickable}
                    onClick={() => clickable && onSelectMatch(m)}
                    data-testid={`bracket-match-card-${m.id}`}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors",
                      isCompleted
                        ? "border-emerald-500/35 border-l-2 border-l-emerald-500 bg-card/80"
                        : "border-border border-l-2 border-l-blue-500/60 bg-muted",
                      clickable &&
                        "hover:border-primary/50 hover:bg-card cursor-pointer",
                      isMatchHit && "border-primary/60 bg-primary/5"
                    )}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div
                        className={cn(
                          "truncate rounded px-1.5 py-0.5",
                          p1IsChamp
                            ? "bg-amber-500/20 font-bold text-amber-200 ring-1 ring-amber-400/60"
                            : p1IsRunnerUp
                              ? "bg-slate-400/20 font-bold text-slate-100 ring-1 ring-slate-300/60"
                              : p1Won && "font-bold text-emerald-300"
                        )}
                      >
                        {m.player1Name ?? t("tbdPlayer")}
                      </div>
                      <div
                        className={cn(
                          "truncate rounded px-1.5 py-0.5",
                          p2IsChamp
                            ? "bg-amber-500/20 font-bold text-amber-200 ring-1 ring-amber-400/60"
                            : p2IsRunnerUp
                              ? "bg-slate-400/20 font-bold text-slate-100 ring-1 ring-slate-300/60"
                              : p2Won && "font-bold text-emerald-300"
                        )}
                      >
                        {m.player2Name ?? t("tbdPlayer")}
                      </div>
                      {m.setScores.length > 0 ? (
                        <div className="px-1.5 pt-0.5 text-[10px] font-mono text-muted-foreground">
                          {t("partialsLabel")}{" "}
                          {m.setScores.map((s) => `${s.p1}-${s.p2}`).join(" · ")}
                        </div>
                      ) : null}
                      {m.tableNumber || m.matchTime ? (
                        <div className="flex flex-wrap items-center gap-2 px-1.5 pt-0.5 text-[10px] text-muted-foreground">
                          {m.tableNumber ? (
                            <span>{t("tableBadge", { table: m.tableNumber })}</span>
                          ) : null}
                          {m.matchTime ? (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="h-2.5 w-2.5" />
                              {formatMatchScheduleLabel(m.matchTime, locale)}
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {m.scoreboardSessionId && m.status === "IN_PROGRESS" ? (
                        <Badge variant="destructive" className="gap-1 text-[10px]">
                          <Radio className="h-2.5 w-2.5" />
                          {t("liveBadge")}
                        </Badge>
                      ) : null}
                      {m.status === "WALKOVER" ? (
                        <Badge variant="outline">W.O.</Badge>
                      ) : m.status === "COMPLETED" ? (
                        <span className="font-mono font-semibold text-foreground tabular-nums">
                          {m.player1SetsWon} - {m.player2SetsWon}
                        </span>
                      ) : (
                        <Badge variant="secondary" className="text-[10px]">
                          Bo{m.bestOfSets}
                        </Badge>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}

export function TournamentGroupsView<T extends BracketEngineView = TournamentBracketResponseView>({
  bracket,
  leagueId,
  bracketBaseUrlOverride,
  searchQuery,
  onSelectMatch,
  onUpdated,
  onAdvanceKnockout,
  isAdvancing
}: TournamentGroupsViewProps<T>) {
  const t = useTranslations("leagues.bracket");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();
  const [isRegenerating, setIsRegenerating] = useState(false);

  const trimmedSearch = searchQuery?.trim() ?? "";
  const visibleGroups = trimmedSearch
    ? bracket.groups.filter(
        (grp) =>
          grp.standings.some((row) =>
            matchesAthleteQuery(
              trimmedSearch,
              row.displayName,
              row.partnerDisplayName
            )
          ) ||
          grp.participants.some((p) =>
            matchesAthleteQuery(trimmedSearch, p.displayName, p.partnerDisplayName)
          )
      )
    : bracket.groups;

  const hasRecordedGames =
    bracket.groups.some((grp) =>
      grp.matches.some(
        (m) =>
          m.status === "COMPLETED" ||
          m.status === "WALKOVER" ||
          m.status === "IN_PROGRESS" ||
          m.setScores.length > 0
      )
    ) ||
    (!bracket.isKnockoutProjected &&
      bracket.knockoutMatches.some(
        (m) =>
          m.status === "COMPLETED" ||
          m.status === "WALKOVER" ||
          m.status === "IN_PROGRESS" ||
          m.setScores.length > 0
      ));

  const handleRegenerateGroups = async () => {
    if (hasRecordedGames || isRegenerating) return;
    setIsRegenerating(true);
    try {
      const token = await getToken();
      const bracketRoot =
        bracketBaseUrlOverride ??
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(leagueId)}/stages/${encodeURIComponent(bracket.stage?.id ?? bracket.tournament?.id ?? "")}/categories/${encodeURIComponent(bracket.category.id)}/bracket`;
      const res = await fetch(`${bracketRoot}/generate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-locale": locale,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ onlyIfNoGamesRecorded: true })
      });
      if (res.ok) {
        onUpdated((await res.json()) as T);
      }
    } finally {
      setIsRegenerating(false);
    }
  };

  const canAdvance =
    bracket.canManage &&
    bracket.config.format === "GROUPS_AND_KNOCKOUT" &&
    bracket.allGroupMatchesCompleted &&
    !bracket.hasUnresolvedGroupTies &&
    (bracket.knockoutMatches.length === 0 || Boolean(bracket.isKnockoutProjected));

  return (
    <div className="space-y-4" data-testid="tournament-groups-section">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-foreground text-base">
          {t("groupsTitle")}
        </h3>

        <div className="flex flex-wrap items-center gap-2">
          {bracket.canManage ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={hasRecordedGames || isRegenerating}
              title={
                hasRecordedGames ? t("regenerateGroupsDisabledHint") : undefined
              }
              onClick={() => void handleRegenerateGroups()}
              className="gap-1.5"
              data-testid="regenerate-groups-btn"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>
                {isRegenerating
                  ? t("regeneratingGroups")
                  : t("regenerateGroupsCta")}
              </span>
            </Button>
          ) : null}

          {canAdvance ? (
            <Button
              type="button"
              size="sm"
              disabled={isAdvancing}
              onClick={() => void onAdvanceKnockout()}
              className="gap-1.5"
              data-testid="advance-knockout-btn"
            >
              <span>
                {isAdvancing ? t("advancingKnockout") : t("advanceKnockoutCta")}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ) : null}
        </div>
      </div>

      {visibleGroups.length === 0 && bracket.groups.length > 0 ? (
        <Card
          className="p-6 text-center text-sm text-muted-foreground"
          data-testid="groups-search-empty"
        >
          {t("noGroupsMatchSearch", { query: trimmedSearch })}
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleGroups.map((grp) => (
            <GroupCard
              key={grp.id}
              group={grp}
              bracket={bracket}
              leagueId={leagueId}
              bracketBaseUrlOverride={bracketBaseUrlOverride}
              searchQuery={trimmedSearch}
              onSelectMatch={onSelectMatch}
              onUpdated={onUpdated}
            />
          ))}
        </div>
      )}
    </div>
  );
}
