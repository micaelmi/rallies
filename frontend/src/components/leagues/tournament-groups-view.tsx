"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowRight, ArrowUp, Radio } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
import type {
  TournamentBracketResponseView,
  TournamentGroupView,
  TournamentMatchView
} from "./league-types";

type TournamentGroupsViewProps = {
  bracket: TournamentBracketResponseView;
  leagueId: string;
  onSelectMatch: (match: TournamentMatchView) => void;
  onUpdated: (next: TournamentBracketResponseView) => void;
  onAdvanceKnockout: () => Promise<void>;
  isAdvancing: boolean;
};

function GroupCard({
  group,
  bracket,
  leagueId,
  onSelectMatch,
  onUpdated
}: {
  group: TournamentGroupView;
  bracket: TournamentBracketResponseView;
  leagueId: string;
  onSelectMatch: (match: TournamentMatchView) => void;
  onUpdated: (next: TournamentBracketResponseView) => void;
}) {
  const t = useTranslations("leagues.bracket");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();

  const hasDeadlock = group.standings.some((row) => row.hasUnresolvedTie);
  const [tiebreakOrder, setTiebreakOrder] = useState<string[]>(() =>
    group.standings.map((r) => r.participantId)
  );
  const [isSavingTiebreak, setIsSavingTiebreak] = useState(false);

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
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(leagueId)}/stages/${encodeURIComponent(bracket.stage.id)}/categories/${encodeURIComponent(bracket.category.id)}/bracket/groups/${encodeURIComponent(group.id)}/tiebreak`,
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
        onUpdated((await res.json()) as TournamentBracketResponseView);
      }
    } finally {
      setIsSavingTiebreak(false);
    }
  };

  const advancingPerGroup =
    bracket.config.format === "GROUPS_AND_KNOCKOUT"
      ? (bracket.config.advancingPerGroup ?? 2)
      : 0;

  return (
    <Card
      className="p-4 sm:p-5 space-y-4"
      data-testid={`bracket-group-card-${group.displayOrder}`}
    >
      <div className="flex items-center justify-between">
        <h4 className="font-semibold text-base text-foreground">{group.name}</h4>
        <Badge variant="outline">{group.participants.length}</Badge>
      </div>

      {/* Group Standings Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border/80 text-muted-foreground">
              <th className="py-1.5 text-left pr-2">#</th>
              <th className="py-1.5 text-left">Player</th>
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
              return (
                <tr
                  key={row.participantId}
                  data-testid={`group-standing-row-${row.leaguePlayerId}`}
                  className={cn(
                    "border-b border-border/40",
                    isCutoffRow && "border-b-2 border-b-emerald-500/70",
                    row.advances && "bg-emerald-500/5"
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
          className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs"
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
                  className="flex items-center justify-between rounded bg-card/80 px-2 py-1"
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

      {/* Group Matches */}
      <div className="space-y-1.5 pt-1">
        {group.matches.map((m) => {
          const clickable = bracket.canManage;
          const p1Won = m.winnerId && m.winnerId === m.player1Id;
          const p2Won = m.winnerId && m.winnerId === m.player2Id;
          return (
            <button
              key={m.id}
              type="button"
              disabled={!clickable}
              onClick={() => clickable && onSelectMatch(m)}
              data-testid={`bracket-match-card-${m.id}`}
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/15 px-3 py-2 text-left text-xs transition-colors",
                clickable && "hover:border-primary/50 hover:bg-muted/30 cursor-pointer"
              )}
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className={cn("truncate", p1Won && "font-bold text-primary")}>
                  {m.player1Name ?? t("tbdPlayer")}
                </div>
                <div className={cn("truncate", p2Won && "font-bold text-primary")}>
                  {m.player2Name ?? t("tbdPlayer")}
                </div>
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
    </Card>
  );
}

export function TournamentGroupsView({
  bracket,
  leagueId,
  onSelectMatch,
  onUpdated,
  onAdvanceKnockout,
  isAdvancing
}: TournamentGroupsViewProps) {
  const t = useTranslations("leagues.bracket");

  const canAdvance =
    bracket.canManage &&
    bracket.config.format === "GROUPS_AND_KNOCKOUT" &&
    bracket.allGroupMatchesCompleted &&
    !bracket.hasUnresolvedGroupTies &&
    bracket.knockoutMatches.length === 0;

  return (
    <div className="space-y-4" data-testid="tournament-groups-section">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-foreground text-base">
          {t("groupsTitle")}
        </h3>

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

      <div className="grid gap-4 md:grid-cols-2">
        {bracket.groups.map((grp) => (
          <GroupCard
            key={grp.id}
            group={grp}
            bracket={bracket}
            leagueId={leagueId}
            onSelectMatch={onSelectMatch}
            onUpdated={onUpdated}
          />
        ))}
      </div>
    </div>
  );
}
