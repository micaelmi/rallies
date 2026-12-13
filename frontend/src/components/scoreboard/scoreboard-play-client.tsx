"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import {
  ArrowLeftRight,
  Check,
  Copy,
  Flag,
  Lock,
  Radio,
  Repeat,
  RotateCcw,
  Sparkles,
  Volume2,
  Wifi,
  WifiOff
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { dispatchWalletUpdated } from "@/components/wallet/wallet-balance-badge";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getApiBaseUrl } from "@/lib/api/config";
import {
  applyOptimisticPoint,
  BROADCAST_UPGRADE_COST,
  computeCurrentServer,
  formatTeamLabel,
  getScoreboardWsUrl,
  type EphemeralRoomView,
  type ScoreboardServerMessage,
  type ScoringSide
} from "./scoreboard-utils";

type Props = {
  sessionId: string;
};

function playTapTone(delta: 1 | -1): void {
  if (typeof window === "undefined") {
    return;
  }
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(delta === 1 ? 15 : 25);
  }
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      return;
    }
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = delta === 1 ? 660 : 340;
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 150);
  } catch {
    // Ignore audio context blocks in headless or muted browsers
  }
}

export function ScoreboardPlayClient({ sessionId }: Props) {
  const t = useTranslations("scoreboard");
  const locale = useLocale();
  const router = useRouter();
  const getToken = useOptionalAuthToken();

  const [room, setRoom] = useState<EphemeralRoomView | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [pendingSetConfirmation, setPendingSetConfirmation] = useState<{
    scoringSide: ScoringSide;
    gameNumber: number;
    pointsA: number;
    pointsB: number;
    isMatchWinningSet: boolean;
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const unackedPointsRef = useRef(0);
  const pendingControlSyncRef = useRef(0);
  const navigatedHistoryRef = useRef(false);
  const swipeStartYRef = useRef<Record<ScoringSide, number | null>>({ A: null, B: null });
  const didSwipeRef = useRef<Record<ScoringSide, boolean>>({ A: false, B: false });

  const navigateToHistoryOnce = useCallback(() => {
    if (navigatedHistoryRef.current) {
      return;
    }
    navigatedHistoryRef.current = true;
    router.push("/profiles/history");
  }, [router]);

  const fetchRoomSnapshot = useCallback(async () => {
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
      if (response.status === 404 || response.status === 403) {
        setNotFound(true);
        return;
      }
      if (!response.ok) {
        setErrorMessage(t("unknownError"));
        return;
      }
      const data = (await response.json()) as EphemeralRoomView;
      setRoom(data);
    } catch {
      setErrorMessage(t("unknownError"));
    } finally {
      setLoading(false);
    }
  }, [getToken, sessionId, t]);

  useEffect(() => {
    void fetchRoomSnapshot();
  }, [fetchRoomSnapshot]);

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
          if (payload.type === "error") {
            unackedPointsRef.current = 0;
            pendingControlSyncRef.current = 0;
            setErrorMessage(
              payload.code === "UNAUTHORIZED_SCOREBOARD_ACTION"
                ? t("unauthorizedControlError")
                : t("unknownError")
            );
            void fetchRoomSnapshot();
            return;
          }
          if (payload.type === "point_scored") {
            if (unackedPointsRef.current > 0) {
              unackedPointsRef.current -= 1;
            }
            if (
              unackedPointsRef.current === 0 &&
              pendingControlSyncRef.current === 0
            ) {
              setRoom((prev) => ({
                ...payload.room,
                canControl: payload.room.canControl ?? prev?.canControl
              }));
            }
            return;
          }
          if (payload.type === "set_finished") {
            if (
              unackedPointsRef.current === 0 &&
              pendingControlSyncRef.current === 0
            ) {
              setRoom((prev) => ({
                ...payload.room,
                canControl: payload.room.canControl ?? prev?.canControl
              }));
            }
            return;
          }
          if (payload.type === "room_state" || payload.type === "broadcast_unlocked") {
            unackedPointsRef.current = 0;
            if (pendingControlSyncRef.current > 0) {
              pendingControlSyncRef.current -= 1;
            }
            if (pendingControlSyncRef.current === 0) {
              setRoom((prev) => ({
                ...payload.room,
                canControl: payload.room.canControl ?? prev?.canControl
              }));
            }
            return;
          }
          if (payload.type === "match_finished") {
            navigateToHistoryOnce();
          }
        } catch {
          // Ignore malformed WS payloads
        }
      };

      ws.onclose = (event) => {
        if (!active) {
          return;
        }
        setWsConnected(false);
        wsRef.current = null;

        if (event.code === 1000 || event.code === 4003 || event.code === 4004) {
          return;
        }

        const delayMs = Math.min(5000, 600 * 2 ** attempt);
        attempt += 1;
        reconnectTimer = window.setTimeout(() => {
          void fetchRoomSnapshot();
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
  }, [fetchRoomSnapshot, getToken, navigateToHistoryOnce, sessionId]);

  const commitPointMutation = useCallback(
    async (scoringSide: ScoringSide, pointsDelta: 1 | -1) => {
      if (!room || room.status === "FINISHED" || room.matchWinnerSide !== null) {
        return;
      }
      if (room.canControl === false) {
        setErrorMessage(t("unauthorizedControlError"));
        return;
      }

      if (pointsDelta === -1) {
        const currentScore = scoringSide === "A" ? room.pointsA : room.pointsB;
        if (currentScore <= 0) {
          return;
        }
      }

      playTapTone(pointsDelta);
      setErrorMessage(null);
      setRoom((prev) => (prev ? applyOptimisticPoint(prev, scoringSide, pointsDelta) : prev));

      const socket = wsRef.current;
      if (socket && socket.readyState === WebSocket.OPEN) {
        unackedPointsRef.current += 1;
        socket.send(
          JSON.stringify({
            scoringSide,
            pointsDelta,
            timestamp: new Date().toISOString()
          })
        );
        return;
      }

      try {
        const token = await getToken();
        const headers: Record<string, string> = {
          "Content-Type": "application/json"
        };
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
        const response = await fetch(
          `${getApiBaseUrl()}/scoreboard/sessions/${encodeURIComponent(sessionId)}/points`,
          {
            method: "POST",
            headers,
            body: JSON.stringify({
              scoringSide,
              pointsDelta,
              timestamp: new Date().toISOString()
            })
          }
        );
        if (response.ok) {
          const result = (await response.json()) as { room: EphemeralRoomView };
          setRoom((prev) => ({
            ...result.room,
            canControl: result.room.canControl ?? prev?.canControl
          }));
        } else {
          if (response.status === 403) {
            setErrorMessage(t("unauthorizedControlError"));
          }
          void fetchRoomSnapshot();
        }
      } catch {
        void fetchRoomSnapshot();
      }
    },
    [fetchRoomSnapshot, getToken, room, sessionId, t]
  );

  const sendPointMutation = useCallback(
    async (scoringSide: ScoringSide, pointsDelta: 1 | -1) => {
      if (
        !room ||
        room.status === "FINISHED" ||
        room.matchWinnerSide !== null ||
        pendingSetConfirmation !== null
      ) {
        return;
      }

      if (pointsDelta === 1) {
        const nextPointsA = scoringSide === "A" ? room.pointsA + 1 : room.pointsA;
        const nextPointsB = scoringSide === "B" ? room.pointsB + 1 : room.pointsB;
        const setReachedEnd =
          (nextPointsA >= 11 && nextPointsA - nextPointsB >= 2) ||
          (nextPointsB >= 11 && nextPointsB - nextPointsA >= 2);

        if (setReachedEnd) {
          playTapTone(1);
          const setsToWin = Math.floor(room.bestOf / 2) + 1;
          const nextSetsForSide = (scoringSide === "A" ? room.setsWonA : room.setsWonB) + 1;
          setPendingSetConfirmation({
            scoringSide,
            gameNumber: room.currentGameNumber,
            pointsA: nextPointsA,
            pointsB: nextPointsB,
            isMatchWinningSet: nextSetsForSide >= setsToWin
          });
          return;
        }
      }

      await commitPointMutation(scoringSide, pointsDelta);
    },
    [commitPointMutation, pendingSetConfirmation, room]
  );

  function handleDenySetScore() {
    playTapTone(-1);
    setPendingSetConfirmation(null);
  }

  function handleConfirmSetScore() {
    if (!pendingSetConfirmation) {
      return;
    }
    const confirmed = pendingSetConfirmation;
    setPendingSetConfirmation(null);
    void commitPointMutation(confirmed.scoringSide, 1);
  }

  function handleZonePointerDown(side: ScoringSide, event: PointerEvent<HTMLDivElement>) {
    swipeStartYRef.current[side] = event.clientY;
    didSwipeRef.current[side] = false;
  }

  function handleZonePointerUp(side: ScoringSide, event: PointerEvent<HTMLDivElement>) {
    const startY = swipeStartYRef.current[side];
    swipeStartYRef.current[side] = null;
    if (startY !== null && event.clientY - startY > 45) {
      didSwipeRef.current[side] = true;
      void sendPointMutation(side, -1);
    }
  }

  function handleZoneClick(side: ScoringSide) {
    if (didSwipeRef.current[side]) {
      didSwipeRef.current[side] = false;
      return;
    }
    void sendPointMutation(side, 1);
  }

  async function handleFinishMatch() {
    if (!room || isFinishing) {
      return;
    }
    setIsFinishing(true);
    setErrorMessage(null);
    try {
      const token = await getToken();
      const headers: Record<string, string> = {
        "Content-Type": "application/json"
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const response = await fetch(
        `${getApiBaseUrl()}/scoreboard/sessions/${encodeURIComponent(sessionId)}/finish`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({})
        }
      );
      if (!response.ok) {
        setErrorMessage(t("unknownError"));
        setIsFinishing(false);
        return;
      }
      navigateToHistoryOnce();
    } catch {
      setErrorMessage(t("unknownError"));
      setIsFinishing(false);
    }
  }

  async function handleUpgradeBroadcast() {
    if (!room || isUpgrading) {
      return;
    }
    setIsUpgrading(true);
    setErrorMessage(null);
    try {
      const token = await getToken();
      const headers: Record<string, string> = {
        "Content-Type": "application/json"
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const response = await fetch(
        `${getApiBaseUrl()}/scoreboard/sessions/${encodeURIComponent(sessionId)}/broadcast-unlock`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            idempotencyKey: crypto.randomUUID()
          })
        }
      );
      if (!response.ok) {
        setErrorMessage(t("unknownError"));
        return;
      }
      const updated = (await response.json()) as EphemeralRoomView;
      setRoom(updated);
      setShowUpgradeModal(false);

      const walletResponse = await fetch(`${getApiBaseUrl()}/wallet/balance`, { headers });
      if (walletResponse.ok) {
        const walletData = (await walletResponse.json()) as { balance?: number };
        if (typeof walletData.balance === "number") {
          dispatchWalletUpdated(walletData.balance);
        }
      }
    } catch {
      setErrorMessage(t("unknownError"));
    } finally {
      setIsUpgrading(false);
    }
  }

  async function handleCopyWatchLink() {
    if (typeof window === "undefined") {
      return;
    }
    const watchUrl = `${window.location.origin}/${locale}/scoreboard/watch/${sessionId}`;
    try {
      await navigator.clipboard.writeText(watchUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  }

  async function handleSwitchSides() {
    if (!room || isFinished || pendingSetConfirmation !== null) {
      return;
    }
    if (room.canControl === false) {
      setErrorMessage(t("unauthorizedControlError"));
      return;
    }
    setErrorMessage(null);
    setRoom((prev) =>
      prev ? { ...prev, sidesSwapped: !prev.sidesSwapped } : prev
    );

    const socket = wsRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) {
      pendingControlSyncRef.current += 1;
      socket.send(JSON.stringify({ action: "switch_sides" }));
      return;
    }

    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const response = await fetch(
        `${getApiBaseUrl()}/scoreboard/sessions/${encodeURIComponent(sessionId)}/switch-sides`,
        {
          method: "POST",
          headers
        }
      );
      if (response.ok) {
        const updated = (await response.json()) as EphemeralRoomView;
        setRoom((prev) => ({
          ...updated,
          canControl: updated.canControl ?? prev?.canControl
        }));
      } else {
        if (response.status === 403) {
          setErrorMessage(t("unauthorizedControlError"));
        }
        void fetchRoomSnapshot();
      }
    } catch {
      void fetchRoomSnapshot();
    }
  }

  async function handleSwitchServer() {
    if (!room || isFinished || pendingSetConfirmation !== null) {
      return;
    }
    if (room.canControl === false) {
      setErrorMessage(t("unauthorizedControlError"));
      return;
    }
    setErrorMessage(null);
    setRoom((prev) => {
      if (!prev) return prev;
      const nextInitialServer: ScoringSide =
        prev.initialServerSide === "A" ? "B" : "A";
      return {
        ...prev,
        initialServerSide: nextInitialServer,
        currentServerSide: computeCurrentServer(
          prev.pointsA,
          prev.pointsB,
          nextInitialServer
        )
      };
    });

    const socket = wsRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) {
      pendingControlSyncRef.current += 1;
      socket.send(JSON.stringify({ action: "switch_server" }));
      return;
    }

    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const response = await fetch(
        `${getApiBaseUrl()}/scoreboard/sessions/${encodeURIComponent(sessionId)}/switch-server`,
        {
          method: "POST",
          headers
        }
      );
      if (response.ok) {
        const updated = (await response.json()) as EphemeralRoomView;
        setRoom((prev) => ({
          ...updated,
          canControl: updated.canControl ?? prev?.canControl
        }));
      } else {
        if (response.status === 403) {
          setErrorMessage(t("unauthorizedControlError"));
        }
        void fetchRoomSnapshot();
      }
    } catch {
      void fetchRoomSnapshot();
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-muted-foreground">
        Loading...
      </div>
    );
  }

  if (notFound || !room) {
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <CardTitle>{t("roomNotFound")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Link href="/scoreboard" className={buttonVariants({ variant: "default" })}>
            {t("backToLobby")}
          </Link>
        </CardContent>
      </Card>
    );
  }

  const teamALabel = formatTeamLabel(room.playerANames ?? [], t("sideADefault"));
  const teamBLabel = formatTeamLabel(room.playerBNames ?? [], t("sideBDefault"));
  const completedGames = room.completedGames ?? [];
  const isFinished = room.status === "FINISHED" || room.matchWinnerSide !== null;
  const isSidesSwapped = Boolean(room.sidesSwapped);
  const deuceActive = !isFinished && room.isDeuce;
  const matchPointSide = !isFinished ? room.matchPointSide : null;
  const gamePointSide = !isFinished && !matchPointSide ? room.gamePointSide : null;

  const sideConfigA = {
    side: "A" as const,
    label: teamALabel,
    points: pendingSetConfirmation ? pendingSetConfirmation.pointsA : room.pointsA,
    sets: room.setsWonA,
    theme:
      "border-sky-500/40 bg-gradient-to-br from-sky-950 via-slate-950 to-slate-900 text-white"
  };
  const sideConfigB = {
    side: "B" as const,
    label: teamBLabel,
    points: pendingSetConfirmation ? pendingSetConfirmation.pointsB : room.pointsB,
    sets: room.setsWonB,
    theme:
      "border-rose-500/40 bg-gradient-to-br from-rose-950 via-slate-950 to-slate-900 text-white"
  };
  const orderedSides = isSidesSwapped
    ? [sideConfigB, sideConfigA]
    : [sideConfigA, sideConfigB];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={wsConnected ? "default" : "outline"} className="gap-1.5">
            {wsConnected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {wsConnected ? t("liveConnected") : t("reconnecting")}
          </Badge>

          <Badge variant="secondary">
            {t("setProgress", { current: room.currentGameNumber, bestOf: room.bestOf })}
          </Badge>

          {!room.isPrivate ? (
            <Badge className="gap-1 bg-emerald-600 text-white">
              <Radio className="h-3 w-3" />
              {t("spectatorsPublicBadge")}
            </Badge>
          ) : (
            <Badge variant="outline" className="gap-1">
              <Lock className="h-3 w-3" />
              {t("spectatorsPrivateBadge")}
            </Badge>
          )}

          {deuceActive ? (
            <Badge variant="destructive" data-testid="badge-deuce">
              {t("deuce")}
            </Badge>
          ) : null}

          {matchPointSide ? (
            <Badge className="bg-amber-500 text-slate-950" data-testid="badge-match-point">
              {t("matchPoint")} ({matchPointSide === "A" ? teamALabel : teamBLabel})
            </Badge>
          ) : null}

          {gamePointSide ? (
            <Badge variant="secondary" data-testid="badge-game-point">
              {t("gamePoint")}
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFinished || pendingSetConfirmation !== null}
            onClick={() => void handleSwitchSides()}
            data-testid="switch-sides-btn"
          >
            <ArrowLeftRight className="mr-1.5 h-3.5 w-3.5" />
            {t("switchSides")}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFinished || pendingSetConfirmation !== null}
            onClick={() => void handleSwitchServer()}
            data-testid="switch-server-btn"
          >
            <Repeat className="mr-1.5 h-3.5 w-3.5" />
            {t("switchServer")}
          </Button>

          <Button type="button" variant="outline" size="sm" onClick={handleCopyWatchLink}>
            {copiedLink ? <Check className="mr-1.5 h-3.5 w-3.5" /> : <Copy className="mr-1.5 h-3.5 w-3.5" />}
            {copiedLink ? t("linkCopied") : t("copyWatchLink")}
          </Button>

          {!room.broadcastUnlocked ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowUpgradeModal(true)}
              data-testid="open-upgrade-broadcast-btn"
            >
              <Sparkles className="mr-1.5 h-3.5 w-3.5" />
              {t("upgradeBroadcast")}
            </Button>
          ) : null}

          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={isFinishing}
            onClick={handleFinishMatch}
            data-testid="finish-match-btn"
          >
            <Flag className="mr-1.5 h-3.5 w-3.5" />
            {isFinishing ? t("finishingMatch") : t("finishMatch")}
          </Button>
        </div>
      </div>

      {room.canControl === false ? (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-200"
          data-testid="scoreboard-readonly-notice"
        >
          <span>{t("unauthorizedControlError")}</span>
          <Link
            href={`/scoreboard/watch/${encodeURIComponent(sessionId)}`}
            className="font-semibold text-primary underline underline-offset-2"
          >
            {t("openWatchModeLink")}
          </Link>
        </div>
      ) : null}

      {errorMessage ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {errorMessage}
        </p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2" data-testid="scoreboard-sides-grid">
        {orderedSides.map((sideConfig) => {
          const isServing = room.currentServerSide === sideConfig.side;
          return (
            <div key={sideConfig.side} className="space-y-2">
              <div
                role="button"
                tabIndex={0}
                aria-label={`${sideConfig.label} ${t("tapToScore")}`}
                data-testid={`score-zone-${sideConfig.side}`}
                onPointerDown={(event) => handleZonePointerDown(sideConfig.side, event)}
                onPointerUp={(event) => handleZonePointerUp(sideConfig.side, event)}
                onClick={() => handleZoneClick(sideConfig.side)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    void sendPointMutation(sideConfig.side, 1);
                  }
                }}
                className={`relative flex min-h-[260px] select-none flex-col justify-between rounded-2xl border-2 p-6 shadow-lg transition active:scale-[0.99] sm:min-h-[340px] ${sideConfig.theme}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-white/60">
                      {sideConfig.side === "A" ? "Side A" : "Side B"}
                    </p>
                    <h2 className="mt-0.5 text-xl font-bold sm:text-2xl">{sideConfig.label}</h2>
                  </div>

                  <div className="flex items-center gap-2">
                    {isServing ? (
                      <Badge
                        className="bg-emerald-400 font-semibold text-slate-950"
                        data-testid={`serve-badge-${sideConfig.side}`}
                      >
                        <Volume2 className="mr-1 h-3 w-3" />
                        {t("serve")}
                      </Badge>
                    ) : null}
                    <Badge
                      variant="outline"
                      className="border-white/30 bg-white/10 text-base font-bold text-white"
                      data-testid={`sets-${sideConfig.side}`}
                    >
                      {sideConfig.sets}
                    </Badge>
                  </div>
                </div>

                <div className="my-4 flex items-center justify-center">
                  <span
                    className="font-mono text-7xl font-black tabular-nums tracking-tight sm:text-9xl"
                    data-testid={`score-value-${sideConfig.side}`}
                  >
                    {sideConfig.points}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-white/65">
                  <span>{t("tapToScore")}</span>
                  <span>{t("swipeToUndo")}</span>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full gap-1.5"
                disabled={sideConfig.points <= 0 || isFinished}
                onClick={() => void sendPointMutation(sideConfig.side, -1)}
                data-testid={`undo-${sideConfig.side}`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t("undoPoint")} ({sideConfig.label})
              </Button>
            </div>
          );
        })}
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

      {showUpgradeModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          data-testid="upgrade-broadcast-modal"
        >
          <Card className="w-full max-w-md overflow-hidden">
            <CardHeader>
              <CardTitle>{t("upgradeModalTitle")}</CardTitle>
              <CardDescription>{t("upgradeModalDescription")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
                <span>{t("spectatorsPublicBadge")}</span>
                <span className="font-semibold">{BROADCAST_UPGRADE_COST} credits</span>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowUpgradeModal(false)}
                  disabled={isUpgrading}
                >
                  {t("upgradeCancel")}
                </Button>
                <Button
                  type="button"
                  onClick={() => void handleUpgradeBroadcast()}
                  disabled={isUpgrading}
                  data-testid="confirm-upgrade-broadcast-btn"
                >
                  {isUpgrading ? t("upgradingBroadcast") : t("upgradeConfirm")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {pendingSetConfirmation ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          data-testid="set-confirm-modal"
        >
          <Card className="w-full max-w-lg overflow-hidden">
            <CardHeader>
              <CardTitle>
                {t("setConfirmTitle", { setNumber: pendingSetConfirmation.gameNumber })}
              </CardTitle>
              <CardDescription>
                {pendingSetConfirmation.isMatchWinningSet
                  ? t("setConfirmMatchDescription")
                  : t("setConfirmDescription")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/40 px-4 py-3 text-center">
                <div className="flex-1 truncate text-sm font-semibold">
                  {isSidesSwapped ? teamBLabel : teamALabel}
                </div>
                <div
                  className="font-mono text-2xl font-black tabular-nums"
                  data-testid="set-confirm-score"
                >
                  {isSidesSwapped
                    ? `${pendingSetConfirmation.pointsB} - ${pendingSetConfirmation.pointsA}`
                    : `${pendingSetConfirmation.pointsA} - ${pendingSetConfirmation.pointsB}`}
                </div>
                <div className="flex-1 truncate text-sm font-semibold">
                  {isSidesSwapped ? teamALabel : teamBLabel}
                </div>
              </div>
              <div className="flex flex-col-reverse gap-2.5 sm:grid sm:grid-cols-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDenySetScore}
                  className="h-auto min-h-10 w-full whitespace-normal py-2.5 text-center leading-snug"
                  data-testid="deny-set-score-btn"
                >
                  {t("setConfirmDeny")}
                </Button>
                <Button
                  type="button"
                  onClick={handleConfirmSetScore}
                  className="h-auto min-h-10 w-full whitespace-normal py-2.5 text-center leading-snug"
                  data-testid="confirm-set-score-btn"
                >
                  {pendingSetConfirmation.isMatchWinningSet
                    ? t("setConfirmAcceptMatch")
                    : t("setConfirmAccept")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
