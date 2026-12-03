"use client";

import React, { useMemo, useState } from "react";
import { Medal, Radio, ZoomIn, ZoomOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { TournamentMatchView } from "./league-types";

type TournamentBracketTreeProps = {
  knockoutMatches: TournamentMatchView[];
  thirdPlaceMatch: TournamentMatchView | null;
  canManage: boolean;
  onSelectMatch: (match: TournamentMatchView) => void;
};

export function TournamentBracketTree({
  knockoutMatches,
  thirdPlaceMatch,
  canManage,
  onSelectMatch
}: TournamentBracketTreeProps) {
  const t = useTranslations("leagues.bracket");
  const [zoom, setZoom] = useState<number>(1);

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

  const resolveRoundLabel = (roundNumber: number, totalRounds: number) => {
    const diff = totalRounds - roundNumber;
    if (diff === 0) return t("roundFinal");
    if (diff === 1) return t("roundSemifinals");
    if (diff === 2) return t("roundQuarterfinals");
    const size = 2 ** (diff + 1);
    return t("roundOf", { size });
  };

  const renderMatchCard = (m: TournamentMatchView) => {
    const isBye = m.status === "BYE";
    const playable =
      canManage && !isBye && Boolean(m.player1Id && m.player2Id);
    const p1Won = m.winnerId !== null && m.winnerId === m.player1Id;
    const p2Won = m.winnerId !== null && m.winnerId === m.player2Id;

    return (
      <button
        key={m.id}
        type="button"
        disabled={!playable}
        onClick={() => playable && onSelectMatch(m)}
        data-testid={`bracket-match-card-${m.id}`}
        className={cn(
          "w-full rounded-xl border border-border/80 bg-card/85 p-3 text-left text-xs shadow-sm transition-all",
          playable && "hover:border-primary/60 hover:bg-muted/25 cursor-pointer",
          isBye && "opacity-75 border-dashed"
        )}
      >
        <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
          <span>
            {m.stageType === "THIRD_PLACE"
              ? t("roundThirdPlace")
              : `#${m.matchOrder}`}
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
              p1Won ? "bg-primary/15 font-semibold text-primary" : "bg-muted/20"
            )}
          >
            <span className="truncate">{m.player1Name ?? t("tbdPlayer")}</span>
            <span className="font-mono font-bold tabular-nums">
              {m.status === "COMPLETED" || m.status === "WALKOVER"
                ? m.player1SetsWon
                : "-"}
            </span>
          </div>

          <div
            className={cn(
              "flex items-center justify-between gap-2 rounded-md px-2 py-1",
              p2Won ? "bg-primary/15 font-semibold text-primary" : "bg-muted/20"
            )}
          >
            <span className="truncate">
              {isBye && !m.player2Name
                ? t("byeBadge")
                : (m.player2Name ?? t("tbdPlayer"))}
            </span>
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-foreground text-base">
          {t("knockoutTitle")}
        </h3>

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
