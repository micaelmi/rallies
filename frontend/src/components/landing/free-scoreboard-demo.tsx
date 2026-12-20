"use client";

import { useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import { RotateCcw, Sparkles, Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { tactileButtonClasses } from "@/components/shared/tactile-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  applyOptimisticPoint,
  type BestOfSets,
  type EphemeralRoomView,
  type ScoringSide
} from "@/components/scoreboard/scoreboard-utils";
import {
  ScoreboardCourtHalf,
  ScoreboardNetDivider
} from "@/components/scoreboard/scoreboard-table-ui";

function createDemoState(bestOf: BestOfSets = 3): EphemeralRoomView {
  return {
    sessionId: "landing-demo",
    ownerId: "demo",
    matchFormat: "SINGLES",
    bestOf,
    isPrivate: true,
    broadcastUnlocked: false,
    status: "LIVE",
    playerAIds: [],
    playerBIds: [],
    playerANames: ["Side A"],
    playerBNames: ["Side B"],
    currentGameNumber: 1,
    pointsA: 0,
    pointsB: 0,
    setsWonA: 0,
    setsWonB: 0,
    completedGames: [],
    initialServerSide: "A",
    currentServerSide: "A",
    isDeuce: false,
    gamePointSide: null,
    matchPointSide: null,
    matchWinnerSide: null,
    updatedAt: ""
  };
}

export function FreeScoreboardDemo() {
  const t = useTranslations("landing.demoScoreboard");

  // Ephemeral in-memory React state only: page reload clears all scores.
  const [room, setRoom] = useState<EphemeralRoomView>(() => createDemoState(3));

  function handlePoint(side: ScoringSide, delta: 1 | -1) {
    setRoom((prev) => applyOptimisticPoint(prev, side, delta));
  }

  function handleBestOfChange(bestOf: BestOfSets) {
    setRoom(createDemoState(bestOf));
  }

  function handleReset() {
    setRoom((prev) => createDemoState(prev.bestOf));
  }

  const isFinished = room.matchWinnerSide !== null;
  const deuceActive = !isFinished && room.isDeuce;
  const matchPointSide = !isFinished ? room.matchPointSide : null;
  const setPointSide = !isFinished && !matchPointSide ? room.gamePointSide : null;

  return (
    <section
      id="free-scoreboard"
      data-testid="free-scoreboard-demo"
      className="scroll-mt-20 space-y-6 rounded-3xl border border-border bg-card p-5 shadow-md sm:p-8"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <Badge variant="secondary" className="font-semibold uppercase tracking-widest">
            {t("eyebrow")}
          </Badge>
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {t("title")}
          </h2>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            {t("subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">{t("bestOf")}:</span>
          {([1, 3, 5] as const).map((sets) => (
            <Button
              key={sets}
              type="button"
              size="sm"
              variant={room.bestOf === sets ? "default" : "outline"}
              onClick={() => handleBestOfChange(sets)}
              data-testid={`demo-best-of-${sets}`}
            >
              {sets}
            </Button>
          ))}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={handleReset}
            data-testid="demo-reset-btn"
            className="gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t("reset")}
          </Button>
        </div>
      </div>

      {/* Live status badges */}
      <div className="flex flex-wrap items-center gap-2">
        {deuceActive ? <Badge variant="destructive">{t("deuce")}</Badge> : null}
        {matchPointSide ? (
          <Badge className="bg-amber-500 text-slate-950">{t("matchPoint")}</Badge>
        ) : null}
        {setPointSide ? <Badge variant="secondary">{t("setPoint")}</Badge> : null}
        <span className="w-full rounded-xl border border-sky-400/40 bg-sky-500/10 px-4 py-3 text-sm font-semibold leading-relaxed text-sky-100">{t("sessionOnlyNote")}</span>
      </div>

      {/* Match Complete Victory Conversion Banner */}
      <AnimatePresence>
        {isFinished ? (
          <m.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
            data-testid="demo-victory-banner"
            className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-500/15 via-[#152847] to-blue-600/15 p-4 shadow-lg sm:flex-row sm:items-center sm:p-5"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/20 text-amber-300">
                <Trophy className="h-5 w-5" />
              </span>
              <div>
                <p className="font-heading text-lg font-bold text-foreground">
                  {t("victoryTitle")}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t("victorySummary", {
                    winner:
                      room.matchWinnerSide === "A" ? t("sideA") : t("sideB"),
                    setsA: room.setsWonA,
                    setsB: room.setsWonB
                  })}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleReset}
                className="gap-1.5"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t("victoryPlayAgain")}
              </Button>
              <Link
                href="/sign-up"
                className={tactileButtonClasses("blue", "sm", "rounded-xl px-4 font-semibold")}
              >
                {t("victoryPrimaryCta")}
              </Link>
            </div>
          </m.div>
        ) : null}
      </AnimatePresence>

      {/* Interactive Touch Zones (fixed Side A / Side B — no player names) */}
      <div className="grid gap-3 md:grid-cols-[1fr_16px_1fr] md:items-stretch">
        {(() => {
          const totalPointsInSet = room.pointsA + room.pointsB;
          const isDeuceServeMode = room.pointsA >= 10 && room.pointsB >= 10;
          const sides = [
            {
              side: "A" as const,
              label: t("sideA"),
              points: room.pointsA,
              sets: room.setsWonA
            },
            {
              side: "B" as const,
              label: t("sideB"),
              points: room.pointsB,
              sets: room.setsWonB
            }
          ] as const;

          return sides.map((sideConfig, index) => {
            const isServing = room.currentServerSide === sideConfig.side;
            return (
              <div key={sideConfig.side} className="contents">
                {index === 1 ? <ScoreboardNetDivider /> : null}
                <div className="space-y-2">
                  <ScoreboardCourtHalf
                    side={sideConfig.side}
                    label={sideConfig.label}
                    points={sideConfig.points}
                    sets={sideConfig.sets}
                    bestOf={room.bestOf}
                    isServing={isServing}
                    totalPoints={totalPointsInSet}
                    isDeuceMode={isDeuceServeMode}
                    serveLabel={t("serve")}
                    serveLayoutId="demo-serve-pill"
                    interactive
                    zoneAriaLabel={`${sideConfig.label} ${t("tapToScore")}`}
                    zoneTestId={`demo-score-zone-${sideConfig.side}`}
                    scoreTestId={`demo-score-value-${sideConfig.side}`}
                    setsTestId={`demo-sets-${sideConfig.side}`}
                    scoreTextClassName="text-7xl sm:text-8xl"
                    minHeightClassName="min-h-[210px] sm:min-h-[240px]"
                    bottomLeftText={t("tapToScore")}
                    onClick={() => handlePoint(sideConfig.side, 1)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        handlePoint(sideConfig.side, 1);
                      }
                    }}
                  />

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full gap-1.5"
                    disabled={sideConfig.points <= 0 || isFinished}
                    onClick={() => handlePoint(sideConfig.side, -1)}
                    data-testid={`demo-undo-${sideConfig.side}`}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t("undo")} ({sideConfig.label})
                  </Button>
                </div>
              </div>
            );
          });
        })()}
      </div>

      {room.completedGames.length > 0 ? (
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm font-semibold">{t("completedSets")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2 pb-4" data-testid="demo-completed-sets">
            {room.completedGames.map((game) => (
              <Badge key={game.gameNumber} variant="secondary" className="font-display text-sm tabular-nums">
                S{game.gameNumber}: {game.team1Points}-{game.team2Points}
              </Badge>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Unlock advanced features CTA banner */}
      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-primary/30 bg-muted p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <p className="text-sm font-medium text-foreground sm:text-base">{t("unlockCta")}</p>
        </div>
        <Link
          href="/sign-up"
          className={tactileButtonClasses("blue", "default", "shrink-0 rounded-xl px-5")}
          data-testid="demo-unlock-signup-btn"
        >
          {t("unlockButton")}
        </Link>
      </div>
    </section>
  );
}
