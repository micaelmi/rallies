"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Flag, Lock, Radio, Trophy, Wifi, WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getApiBaseUrl } from "@/lib/api/config";
import {
  formatTeamLabel,
  getScoreboardWsUrl,
  type CompletedGameView,
  type EphemeralRoomView,
  type ScoreboardServerMessage
} from "./scoreboard-utils";

type Props = {
  sessionId: string;
};

type FinishedSummary = {
  matchId: string;
  finalScoreA: number;
  finalScoreB: number;
  games: CompletedGameView[];
};

export function ScoreboardWatchClient({ sessionId }: Props) {
  const t = useTranslations("scoreboard");
  const getToken = useOptionalAuthToken();

  const [room, setRoom] = useState<EphemeralRoomView | null>(null);
  const [loading, setLoading] = useState(true);
  const [blockedPrivate, setBlockedPrivate] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [finishedSummary, setFinishedSummary] = useState<FinishedSummary | null>(null);

  const wsRef = useRef<WebSocket | null>(null);

  const fetchSnapshot = useCallback(async () => {
    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const response = await fetch(
        `${getApiBaseUrl()}/scoreboard/sessions/${encodeURIComponent(sessionId)}`,
        { headers }
      );

      if (response.status === 403) {
        setBlockedPrivate(true);
        return;
      }
      if (response.status === 404) {
        setNotFound(true);
        return;
      }
      if (!response.ok) {
        return;
      }

      const data = (await response.json()) as EphemeralRoomView;
      setBlockedPrivate(false);
      setNotFound(false);
      setRoom(data);
    } finally {
      setLoading(false);
    }
  }, [getToken, sessionId]);

  useEffect(() => {
    void fetchSnapshot();
  }, [fetchSnapshot]);

  useEffect(() => {
    let active = true;
    let reconnectTimer: number | undefined;
    let attempt = 0;

    async function connectSocket() {
      if (!active) {
        return;
      }
      const token = await getToken();
      if (!active) {
        return;
      }

      const ws = new WebSocket(getScoreboardWsUrl(sessionId, token));
      wsRef.current = ws;

      ws.onopen = () => {
        if (!active) {
          ws.close();
          return;
        }
        attempt = 0;
        setWsConnected(true);
      };

      ws.onmessage = (event) => {
        if (!active) {
          return;
        }
        try {
          const payload = JSON.parse(String(event.data)) as ScoreboardServerMessage;
          if (
            payload.type === "room_state" ||
            payload.type === "point_scored" ||
            payload.type === "broadcast_unlocked" ||
            payload.type === "set_finished"
          ) {
            setBlockedPrivate(false);
            setNotFound(false);
            setRoom(payload.room);
            return;
          }
          if (payload.type === "match_finished") {
            setFinishedSummary({
              matchId: payload.match.matchId,
              finalScoreA: payload.match.finalScoreA,
              finalScoreB: payload.match.finalScoreB,
              games: payload.match.games
            });
          }
        } catch {
          // Ignore malformed payloads
        }
      };

      ws.onclose = (event) => {
        if (!active) {
          return;
        }
        setWsConnected(false);
        wsRef.current = null;

        if (event.code === 4003) {
          setBlockedPrivate(true);
          return;
        }
        if (event.code === 4004) {
          setNotFound(true);
          return;
        }
        if (event.code === 1000 || event.code === 4008) {
          return;
        }

        const delayMs = Math.min(5000, 600 * 2 ** attempt);
        attempt += 1;
        reconnectTimer = window.setTimeout(() => {
          void fetchSnapshot();
          void connectSocket();
        }, delayMs);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    void connectSocket();

    return () => {
      active = false;
      if (reconnectTimer !== undefined) {
        window.clearTimeout(reconnectTimer);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [fetchSnapshot, getToken, sessionId]);

  if (loading) {
    return (
      <div className="flex min-h-[45vh] items-center justify-center text-sm text-muted-foreground">
        Loading...
      </div>
    );
  }

  if (blockedPrivate) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-amber-500" />
            {t("privateBlockedTitle")}
          </CardTitle>
          <CardDescription>{t("privateBlockedDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/scoreboard" className={buttonVariants({ variant: "outline" })}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t("backToLobby")}
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (notFound || !room) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <CardTitle>{t("roomNotFound")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Link href="/scoreboard" className={buttonVariants({ variant: "outline" })}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t("backToLobby")}
          </Link>
        </CardContent>
      </Card>
    );
  }

  const teamALabel = formatTeamLabel(room.playerANames ?? [], t("sideADefault"));
  const teamBLabel = formatTeamLabel(room.playerBNames ?? [], t("sideBDefault"));
  const completedGames = room.completedGames ?? [];
  const isLive = room.status !== "FINISHED" && room.matchWinnerSide === null && !finishedSummary;
  const isSidesSwapped = Boolean(room.sidesSwapped);
  const deuceActive = isLive && room.isDeuce;
  const matchPointSide = isLive ? room.matchPointSide : null;
  const gamePointSide = isLive && !matchPointSide ? room.gamePointSide : null;

  const watchSideA = {
    side: "A" as const,
    label: teamALabel,
    points: room.pointsA,
    sets: room.setsWonA,
    gradient: "from-sky-950 via-slate-950 to-slate-900 border-sky-500/40"
  };
  const watchSideB = {
    side: "B" as const,
    label: teamBLabel,
    points: room.pointsB,
    sets: room.setsWonB,
    gradient: "from-rose-950 via-slate-950 to-slate-900 border-rose-500/40"
  };
  const orderedWatchSides = isSidesSwapped
    ? [watchSideB, watchSideA]
    : [watchSideA, watchSideB];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="gap-1.5 bg-emerald-600 text-white">
            <Radio className="h-3.5 w-3.5" />
            {t("spectatorReadOnly")}
          </Badge>

          <Badge variant={wsConnected ? "secondary" : "outline"} className="gap-1.5">
            {wsConnected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {wsConnected ? t("liveConnected") : t("reconnecting")}
          </Badge>

          <Badge variant="outline">
            {t("setProgress", { current: room.currentGameNumber, bestOf: room.bestOf })}
          </Badge>

          {deuceActive ? <Badge variant="destructive">{t("deuce")}</Badge> : null}
          {matchPointSide ? (
            <Badge className="bg-amber-500 text-slate-950">{t("matchPoint")}</Badge>
          ) : null}
          {gamePointSide ? <Badge variant="secondary">{t("gamePoint")}</Badge> : null}
        </div>

        <Link href="/scoreboard" className={buttonVariants({ variant: "outline", size: "sm" })}>
          <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
          {t("backToLobby")}
        </Link>
      </div>

      {finishedSummary ? (
        <Card className="border-emerald-500/50 bg-emerald-500/10" data-testid="watch-finished-banner">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
              <Flag className="h-5 w-5" />
              {t("matchFinishedBanner")}
            </CardTitle>
            <CardDescription>
              {t("finalScoreLabel")}: {finishedSummary.finalScoreA} - {finishedSummary.finalScoreB}
            </CardDescription>
          </CardHeader>
        </Card>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2" data-testid="watch-sides-grid">
        {orderedWatchSides.map((sideConfig) => (
          <div
            key={sideConfig.side}
            data-testid={`watch-zone-${sideConfig.side}`}
            className={`flex min-h-[240px] flex-col justify-between rounded-2xl border-2 bg-gradient-to-br p-6 text-white shadow-lg ${sideConfig.gradient}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-white/60">
                  {sideConfig.side === "A" ? "Side A" : "Side B"}
                </p>
                <h2 className="mt-0.5 text-2xl font-bold">{sideConfig.label}</h2>
              </div>

              <div className="flex items-center gap-2">
                {room.currentServerSide === sideConfig.side ? (
                  <Badge
                    className="bg-emerald-400 font-semibold text-slate-950"
                    data-testid={`watch-serve-badge-${sideConfig.side}`}
                  >
                    {t("serve")}
                  </Badge>
                ) : null}
                <Badge
                  variant="outline"
                  className="border-white/30 bg-white/10 text-base font-bold text-white"
                  data-testid={`watch-sets-${sideConfig.side}`}
                >
                  {sideConfig.sets}
                </Badge>
              </div>
            </div>

            <div className="my-4 flex items-center justify-center">
              <span
                className="font-mono text-8xl font-black tabular-nums tracking-tight"
                data-testid={`watch-score-${sideConfig.side}`}
              >
                {sideConfig.points}
              </span>
            </div>

            <div className="flex items-center justify-end text-xs text-white/60">
              <Trophy className="mr-1 h-3.5 w-3.5" />
              {room.matchFormat === "DOUBLES" ? t("doubles") : t("singles")}
            </div>
          </div>
        ))}
      </div>

      {completedGames.length > 0 ? (
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm font-semibold">{t("completedSets")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2 pb-4">
            {completedGames.map((game) => (
              <Badge key={game.gameNumber} variant="secondary" className="font-mono text-xs">
                S{game.gameNumber}: {game.team1Points}-{game.team2Points}
              </Badge>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
