"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, Clock, Medal, Radio, Sparkles, ZoomIn, ZoomOut } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type {
  KnockoutSlotSource,
  TournamentGroupView,
  TournamentMatchView
} from "./league-types";
import { matchesAthleteQuery } from "./tournament-search-utils";

type TournamentBracketTreeProps = {
  knockoutMatches: TournamentMatchView[];
  thirdPlaceMatch: TournamentMatchView | null;
  canManage: boolean;
  isProjected?: boolean | undefined;
  groups?: TournamentGroupView[] | undefined;
  canAdvanceKnockout?: boolean | undefined;
  isAdvancingKnockout?: boolean | undefined;
  onAdvanceKnockout?: (() => Promise<void>) | undefined;
  searchQuery?: string | undefined;
  onSelectMatch: (match: TournamentMatchView) => void;
};

function formatOrdinal(n: number, locale: string): string {
  if (locale.toLowerCase().startsWith("pt")) {
    return `${n}º`;
  }
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export function TournamentBracketTree({
  knockoutMatches,
  thirdPlaceMatch,
  canManage,
  isProjected = false,
  groups,
  canAdvanceKnockout = false,
  isAdvancingKnockout = false,
  onAdvanceKnockout,
  searchQuery,
  onSelectMatch
}: TournamentBracketTreeProps) {
  const t = useTranslations("leagues.bracket");
  const locale = useLocale();
  const [zoom, setZoom] = useState<number>(1);
  const trimmedSearch = searchQuery?.trim() ?? "";

  const rounds = useMemo(() => {
    const byRound = new Map<number, TournamentMatchView[]>();
    let maxRound = 0;
    for (const m of knockoutMatches) {
      maxRound = Math.max(maxRound, m.roundNumber);
      const list = byRound.get(m.roundNumber) ?? [];
      list.push(m);
      byRound.set(m.roundNumber, list);
    }
    const keys = Array.from(byRound.keys()).sort((a, b) => a - b);
    return keys.map((r) => ({
      roundNumber: r,
      totalRounds: maxRound,
      matches: (byRound.get(r) ?? []).sort((a, b) => a.matchOrder - b.matchOrder)
    }));
  }, [knockoutMatches]);

  const groupMatchesSearchMap = useMemo(() => {
    const map = new Map<string, boolean>();
    if (!trimmedSearch || !groups) return map;
    for (const grp of groups) {
      const hasHit =
        grp.participants.some((p) =>
          matchesAthleteQuery(trimmedSearch, p.displayName, p.partnerDisplayName)
        ) ||
        grp.standings.some((s) =>
          matchesAthleteQuery(trimmedSearch, s.displayName, s.partnerDisplayName)
        );
      map.set(grp.name, hasHit);
    }
    return map;
  }, [groups, trimmedSearch]);

  const formatSlotSource = (
    source: KnockoutSlotSource | null | undefined
  ): string | null => {
    if (!source) return null;
    if (source.type === "GROUP_RANK") {
      const ordinal = formatOrdinal(source.rank, locale);
      const match = /^Group\s+(.+)$/i.exec(source.groupName);
      if (match) {
        return t("slotGroupRank", { ordinal, group: match[1]! });
      }
      return t("slotGroupRankCustom", { ordinal, group: source.groupName });
    }
    if (source.type === "MATCH_WINNER") {
      return t("slotMatchWinner", { order: source.matchOrder });
    }
    return t("slotMatchLoser", { order: source.matchOrder });
  };

  const slotMatchesAthleteSearch = (
    playerName: string | null,
    source: KnockoutSlotSource | null | undefined
  ): boolean => {
    if (!trimmedSearch) return false;
    if (playerName) {
      return matchesAthleteQuery(trimmedSearch, playerName);
    }
    if (source?.type === "GROUP_RANK") {
      return groupMatchesSearchMap.get(source.groupName) ?? false;
    }
    return false;
  };

  const resolveRoundLabel = (roundNumber: number, totalRounds: number) => {
    const diff = totalRounds - roundNumber;
    if (diff === 0) return t("roundFinal");
    if (diff === 1) return t("roundSemifinals");
    if (diff === 2) return t("roundQuarterfinals");
    const size = 2 ** (diff + 1);
    return t("roundOf", { size });
  };

  const matchingCount = useMemo(() => {
    if (!trimmedSearch) return 0;
    const all = [
      ...knockoutMatches,
      ...(thirdPlaceMatch ? [thirdPlaceMatch] : [])
    ];
    return all.filter((m) => {
      const hit1 = m.player1Name
        ? matchesAthleteQuery(trimmedSearch, m.player1Name)
        : m.player1Source?.type === "GROUP_RANK" &&
          (groupMatchesSearchMap.get(m.player1Source.groupName) ?? false);
      const hit2 = m.player2Name
        ? matchesAthleteQuery(trimmedSearch, m.player2Name)
        : m.player2Source?.type === "GROUP_RANK" &&
          (groupMatchesSearchMap.get(m.player2Source.groupName) ?? false);
      return Boolean(hit1 || hit2);
    }).length;
  }, [groupMatchesSearchMap, knockoutMatches, thirdPlaceMatch, trimmedSearch]);

  const renderSlotContent = (
    playerName: string | null,
    source: KnockoutSlotSource | null | undefined,
    isByeEmptySlot: boolean
  ) => {
    const sourceLabel = formatSlotSource(source);
    if (playerName) {
      return (
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate">{playerName}</span>
          {source?.type === "GROUP_RANK" && sourceLabel ? (
            <span className="shrink-0 rounded bg-background/70 px-1 py-0.5 text-[9px] font-normal text-muted-foreground">
              {sourceLabel}
            </span>
          ) : null}
        </span>
      );
    }
    if (isByeEmptySlot) {
      return <span className="truncate text-muted-foreground">{t("byeBadge")}</span>;
    }
    if (sourceLabel) {
      return (
        <span className="truncate italic text-muted-foreground">{sourceLabel}</span>
      );
    }
    return <span className="truncate text-muted-foreground">{t("tbdPlayer")}</span>;
  };

  const renderMatchCard = (m: TournamentMatchView) => {
    const isBye = m.status === "BYE";
    const matchIsProjected = isProjected || Boolean(m.isProjected);
    const playable =
      !matchIsProjected &&
      canManage &&
      !isBye &&
      Boolean(m.player1Id && m.player2Id);
    const p1Won = m.winnerId !== null && m.winnerId === m.player1Id;
    const p2Won = m.winnerId !== null && m.winnerId === m.player2Id;
    const hasSearch = Boolean(trimmedSearch);
    const p1Hit = hasSearch && slotMatchesAthleteSearch(m.player1Name, m.player1Source);
    const p2Hit = hasSearch && slotMatchesAthleteSearch(m.player2Name, m.player2Source);
    const isMatchHit = p1Hit || p2Hit;

    return (
      <button
        key={m.id}
        type="button"
        disabled={!playable}
        onClick={() => playable && onSelectMatch(m)}
        data-testid={`bracket-match-card-${m.id}`}
        className={cn(
          "w-full rounded-xl border border-border/80 bg-card/85 p-3 text-left text-xs shadow-sm transition-all",
          matchIsProjected && "border-dashed",
          playable && "hover:border-primary/60 hover:bg-muted/25 cursor-pointer",
          isBye && "opacity-75 border-dashed",
          hasSearch &&
            isMatchHit &&
            "border-primary ring-2 ring-primary/40 bg-primary/5",
          hasSearch && !isMatchHit && "opacity-40"
        )}
      >
        <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
          <span className="inline-flex min-w-0 flex-wrap items-center gap-1.5">
            <span>
              {m.stageType === "THIRD_PLACE"
                ? t("roundThirdPlace")
                : `#${m.matchOrder}`}
            </span>
            {m.tableNumber ? (
              <span className="rounded bg-muted/50 px-1 py-0.5 text-[9px]">
                {t("tableBadge", { table: m.tableNumber })}
              </span>
            ) : null}
            {m.matchTime ? (
              <span className="inline-flex items-center gap-0.5 tabular-nums">
                <Clock className="h-2.5 w-2.5" />
                {m.matchTime}
              </span>
            ) : null}
          </span>
          <div className="flex items-center gap-1">
            {m.scoreboardSessionId && m.status === "IN_PROGRESS" ? (
              <Badge variant="destructive" className="h-4 px-1.5 text-[10px] gap-1">
                <Radio className="h-2.5 w-2.5" />
                {t("liveBadge")}
              </Badge>
            ) : null}
            {isBye ? (
              <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
                {t("byeBadge")}
              </Badge>
            ) : m.status === "WALKOVER" ? (
              <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
                W.O.
              </Badge>
            ) : (
              <span>Bo{m.bestOfSets}</span>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <div
            className={cn(
              "flex items-center justify-between gap-2 rounded-md px-2 py-1",
              p1Won ? "bg-primary/15 font-semibold text-primary" : "bg-muted/20",
              p1Hit && "ring-1 ring-primary/60 bg-primary/15 font-semibold"
            )}
          >
            {renderSlotContent(
              m.player1Name,
              m.player1Source,
              isBye && !m.player1Name && !m.player1Source
            )}
            <span className="font-mono font-bold tabular-nums">
              {m.status === "COMPLETED" || m.status === "WALKOVER"
                ? m.player1SetsWon
                : "-"}
            </span>
          </div>

          <div
            className={cn(
              "flex items-center justify-between gap-2 rounded-md px-2 py-1",
              p2Won ? "bg-primary/15 font-semibold text-primary" : "bg-muted/20",
              p2Hit && "ring-1 ring-primary/60 bg-primary/15 font-semibold"
            )}
          >
            {renderSlotContent(
              m.player2Name,
              m.player2Source,
              isBye && !m.player2Name && !m.player2Source
            )}
            <span className="font-mono font-bold tabular-nums">
              {m.status === "COMPLETED" || m.status === "WALKOVER"
                ? m.player2SetsWon
                : "-"}
            </span>
          </div>
        </div>
      </button>
    );
  };

  return (
    <Card className="p-4 sm:p-5 space-y-4" data-testid="tournament-bracket-tree">
      {isProjected ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-3.5 py-2.5 text-xs"
          data-testid="knockout-projected-banner"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1">
              <Sparkles className="h-3 w-3 text-primary" />
              {t("projectedBannerBadge")}
            </Badge>
            <span className="text-muted-foreground">
              {t("projectedBannerSubtitle")}
            </span>
          </div>
          {canAdvanceKnockout && onAdvanceKnockout ? (
            <Button
              type="button"
              size="sm"
              disabled={isAdvancingKnockout}
              onClick={() => void onAdvanceKnockout()}
              className="gap-1.5"
              data-testid="advance-knockout-from-bracket-btn"
            >
              <span>
                {isAdvancingKnockout
                  ? t("advancingKnockout")
                  : t("startKnockoutCta")}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold text-foreground text-base">
            {t("knockoutTitle")}
          </h3>
          {trimmedSearch ? (
            matchingCount > 0 ? (
              <Badge variant="secondary" data-testid="knockout-search-count">
                {t("knockoutSearchMatches", { count: matchingCount })}
              </Badge>
            ) : (
              <Badge variant="outline" data-testid="knockout-search-empty">
                {t("knockoutSearchNoMatches", { query: trimmedSearch })}
              </Badge>
            )
          ) : null}
        </div>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
            aria-label={t("zoomOut")}
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setZoom(1)}
          >
            {Math.round(zoom * 100)}%
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.15).toFixed(2))))}
            aria-label={t("zoomIn")}
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto pb-2">
        <div
          className="flex items-stretch gap-6 min-w-max origin-top-left transition-transform"
          style={{ transform: `scale(${zoom})` }}
        >
          {rounds.map((col) => (
            <div
              key={col.roundNumber}
              className="flex w-64 shrink-0 flex-col justify-around gap-4"
            >
              <div className="text-center">
                <Badge variant="secondary">
                  {resolveRoundLabel(col.roundNumber, col.totalRounds)}
                </Badge>
              </div>
              <div className="flex flex-1 flex-col justify-around gap-4">
                {col.matches.map((m) => renderMatchCard(m))}
              </div>
            </div>
          ))}

          {thirdPlaceMatch ? (
            <div
              className="flex w-64 shrink-0 flex-col justify-center gap-4 border-l border-border/60 pl-6"
              data-testid="bracket-third-place-section"
            >
              <div className="text-center">
                <Badge variant="outline" className="gap-1">
                  <Medal className="h-3 w-3 text-amber-400" />
                  <span>{t("roundThirdPlace")}</span>
                </Badge>
              </div>
              {renderMatchCard(thirdPlaceMatch)}
            </div>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
