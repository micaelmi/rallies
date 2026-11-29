"use client";

import { useState } from "react";
import { RotateCcw, Sparkles, Volume2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  applyOptimisticPoint,
  type BestOfSets,
  type EphemeralRoomView,
  type ScoringSide
} from "@/components/scoreboard/scoreboard-utils";
import { cn } from "@/lib/utils";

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
      className="scroll-mt-20 space-y-6 rounded-3xl border border-border bg-card/60 p-5 sm:p-8"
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
        <span className="text-xs text-muted-foreground">{t("sessionOnlyNote")}</span>
      </div>

      {/* Interactive Touch Zones (fixed Side A / Side B — no player names) */}
      <div className="grid gap-4 md:grid-cols-2">
        {(
          [
            {
              side: "A" as const,
              label: t("sideA"),
              points: room.pointsA,
              sets: room.setsWonA,
              theme:
                "border-sky-500/40 bg-gradient-to-br from-sky-950 via-slate-950 to-slate-900 text-white"
            },
            {
              side: "B" as const,
              label: t("sideB"),
              points: room.pointsB,
              sets: room.setsWonB,
              theme:
                "border-rose-500/40 bg-gradient-to-br from-rose-950 via-slate-950 to-slate-900 text-white"
            }
          ] as const
        ).map((sideConfig) => {
          const isServing = room.currentServerSide === sideConfig.side;
          return (
            <div key={sideConfig.side} className="space-y-2">
              <div
                role="button"
                tabIndex={0}
                aria-label={`${sideConfig.label} ${t("tapToScore")}`}
                data-testid={`demo-score-zone-${sideConfig.side}`}
                onClick={() => handlePoint(sideConfig.side, 1)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    handlePoint(sideConfig.side, 1);
                  }
                }}
                className={`flex min-h-[210px] cursor-pointer select-none flex-col justify-between rounded-2xl border-2 p-5 shadow-lg transition active:scale-[0.99] sm:min-h-[240px] ${sideConfig.theme}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-lg font-bold tracking-wide">{sideConfig.label}</span>

                  <div className="flex items-center gap-2">
                    {isServing ? (
                      <Badge className="bg-emerald-400 font-semibold text-slate-950">
                        <Volume2 className="mr-1 h-3 w-3" />
                        {t("serve")}
                      </Badge>
                    ) : null}
                    <Badge
                      variant="outline"
                      className="border-white/30 bg-white/10 text-base font-bold text-white"
                      data-testid={`demo-sets-${sideConfig.side}`}
                    >
                      {sideConfig.sets}
                    </Badge>
                  </div>
                </div>

                <div className="my-3 flex items-center justify-center">
                  <span
                    className="font-mono text-7xl font-black tabular-nums tracking-tight sm:text-8xl"
                    data-testid={`demo-score-value-${sideConfig.side}`}
                  >
                    {sideConfig.points}
                  </span>
                </div>

                <p className="text-center text-xs text-white/65">{t("tapToScore")}</p>
              </div>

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
          );
        })}
      </div>

      {room.completedGames.length > 0 ? (
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm font-semibold">{t("completedSets")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2 pb-4" data-testid="demo-completed-sets">
            {room.completedGames.map((game) => (
              <Badge key={game.gameNumber} variant="secondary" className="font-mono text-xs">
                S{game.gameNumber}: {game.team1Points}-{game.team2Points}
              </Badge>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Unlock advanced features CTA banner */}
      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-primary/25 bg-primary/10 p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <p className="text-sm font-medium text-foreground sm:text-base">{t("unlockCta")}</p>
        </div>
        <Link
          href="/sign-up"
          className={cn(buttonVariants({ variant: "default" }), "shrink-0 rounded-full px-5")}
          data-testid="demo-unlock-signup-btn"
        >
          {t("unlockButton")}
        </Link>
      </div>
    </section>
  );
}
