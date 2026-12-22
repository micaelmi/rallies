"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, ExternalLink, Plus, Radio, RefreshCw, Trash2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { MatchUmpirePicker } from "./match-umpire-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DateTimePickerInput } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import type {
  BracketEngineView,
  LeagueMatchFormat,
  SetScoreItem,
  TournamentBracketResponseView,
  TournamentMatchView,
  TournamentParticipantView
} from "./league-types";

export type ScoreModalMatch = Pick<TournamentMatchView,
  "id" | "status" | "player1Id" | "player2Id" | "player1Name" | "player2Name" |
  "bestOfSets" | "tableNumber" | "matchTime" | "scoreboardSessionId" | "winnerId" | "setScores"
>;

type TournamentMatchScoreModalProps<T extends BracketEngineView = TournamentBracketResponseView> = {
  leagueId: string;
  stageId: string;
  categoryId: string;
  bracketBaseUrlOverride?: string | undefined;
  matchFormat: LeagueMatchFormat;
  match: ScoreModalMatch | null;
  umpireRevision?: number;
  onUmpireSaved?: () => void;
  participants: TournamentParticipantView[];
  tournamentStartsAt?: string | null | undefined;
  onClose: () => void;
  onUpdated: (next: T) => void;
};

function toDatePrefix(iso: string | null | undefined): string {
  const d = iso ? new Date(iso) : new Date();
  const valid = Number.isNaN(d.getTime()) ? new Date() : d;
  const yyyy = valid.getFullYear();
  const mm = String(valid.getMonth() + 1).padStart(2, "0");
  const dd = String(valid.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function TournamentMatchScoreModal<T extends BracketEngineView = TournamentBracketResponseView>({
  leagueId,
  stageId,
  categoryId,
  bracketBaseUrlOverride,
  matchFormat,
  match,
  umpireRevision,
  onUmpireSaved,
  participants,
  tournamentStartsAt,
  onClose,
  onUpdated
}: TournamentMatchScoreModalProps<T>) {
  const t = useTranslations("leagues.bracket");
  const tUmpire = useTranslations("matchUmpire");
  const isUmpire = umpireRevision !== undefined;
  const locale = useLocale();
  const getToken = useOptionalAuthToken();
  const router = useRouter();

  const setsToWin = match ? Math.floor(match.bestOfSets / 2) + 1 : 3;

  const [setRows, setSetRows] = useState<Array<{ p1: string; p2: string }>>([]);
  const [tableNumber, setTableNumber] = useState("");
  const [matchTime, setMatchTime] = useState("");
  const [isWalkover, setIsWalkover] = useState(false);
  const [walkoverWinnerId, setWalkoverWinnerId] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);
  const [isLaunchingScoreboard, setIsLaunchingScoreboard] = useState(false);
  const [isSyncingScoreboard, setIsSyncingScoreboard] = useState(false);
  const [downstreamIds, setDownstreamIds] = useState<string[] | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!match) return;
    setTableNumber(match.tableNumber ?? "");
    const rawTime = match.matchTime?.trim() ?? "";
    if (/^\d{1,2}:\d{2}$/.test(rawTime)) {
      const [h, m] = rawTime.split(":");
      setMatchTime(
        `${toDatePrefix(tournamentStartsAt)}T${String(h).padStart(2, "0")}:${m}`
      );
    } else {
      setMatchTime(rawTime);
    }
    setIsWalkover(match.status === "WALKOVER");
    setWalkoverWinnerId(match.winnerId ?? match.player1Id ?? "");
    setDownstreamIds(null);
    setErrorMsg(null);
    if (match.setScores.length > 0) {
      setSetRows(
        match.setScores.map((s) => ({ p1: String(s.p1), p2: String(s.p2) }))
      );
    } else {
      const initialCount = Math.floor(match.bestOfSets / 2) + 1;
      setSetRows(
        Array.from({ length: initialCount }, () => ({ p1: "", p2: "" }))
      );
    }
  }, [match, tournamentStartsAt]);

  if (!match) return null;

  const hasBothPlayers = Boolean(match.player1Id && match.player2Id);

  const bracketRoot =
    bracketBaseUrlOverride ??
    `${getApiBaseUrl()}/leagues/${encodeURIComponent(leagueId)}/stages/${encodeURIComponent(stageId)}/categories/${encodeURIComponent(categoryId)}/bracket`;
  const baseUrl = `${bracketRoot}/matches/${encodeURIComponent(match.id)}`;

  const submitScore = async (resetDownstream: boolean) => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const token = await getToken();
      const parsedSets: SetScoreItem[] = setRows
        .filter((r) => r.p1.trim() !== "" || r.p2.trim() !== "")
        .map((r) => ({
          p1: Math.max(0, Number(r.p1) || 0),
          p2: Math.max(0, Number(r.p2) || 0)
        }));

      if (isUmpire) {
        const url = `${getApiBaseUrl()}/tournaments/${encodeURIComponent(stageId)}/matches/${encodeURIComponent(match.id)}/umpire-result`;
        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify(isWalkover
            ? { revision: umpireRevision, status: "WALKOVER", winnerId: walkoverWinnerId }
            : { revision: umpireRevision, status: "COMPLETED", setScores: parsedSets })
        });
        if (response.ok) onUmpireSaved?.();
        else setErrorMsg(tUmpire(response.status === 403 || response.status === 409 ? "conflict" : "resultError"));
        return;
      }

      const payload = isWalkover
        ? {
            status: "WALKOVER",
            winnerId: walkoverWinnerId || match.player1Id,
            tableNumber: tableNumber.trim() || null,
            matchTime: matchTime.trim() || null,
            resetDownstream
          }
        : {
            status: "COMPLETED",
            setScores: parsedSets,
            tableNumber: tableNumber.trim() || null,
            matchTime: matchTime.trim() || null,
            resetDownstream
          };

      const res = await fetch(baseUrl, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-locale": locale,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(payload)
      });

      if (res.status === 409) {
        const err = (await res.json().catch(() => null)) as {
          error?: { code?: string; details?: { affectedMatchIds?: string[] } };
        } | null;
        if (err?.error?.code === "BRACKET_DOWNSTREAM_MATCH_STARTED") {
          setDownstreamIds(err.error.details?.affectedMatchIds ?? ["downstream"]);
          return;
        }
      }

      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: { details?: { message?: string }; code?: string };
        } | null;
        setErrorMsg(err?.error?.details?.message ?? err?.error?.code ?? "Invalid score");
        return;
      }

      onUpdated((await res.json()) as T);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const submitScheduleOnly = async () => {
    setIsSavingSchedule(true);
    setErrorMsg(null);
    try {
      const token = await getToken();
      const res = await fetch(baseUrl, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-locale": locale,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          scheduleOnly: true,
          tableNumber: tableNumber.trim() || null,
          matchTime: matchTime.trim() || null
        })
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: { details?: { message?: string }; code?: string };
        } | null;
        setErrorMsg(
          err?.error?.details?.message ?? err?.error?.code ?? "Schedule update failed"
        );
        return;
      }
      onUpdated((await res.json()) as T);
      onClose();
    } finally {
      setIsSavingSchedule(false);
    }
  };

  const handleLaunchScoreboard = async () => {
    if (!match.player1Id || !match.player2Id) return;
    setIsLaunchingScoreboard(true);
    setErrorMsg(null);
    try {
      const token = await getToken();
      if (isUmpire) {
        const url = `${getApiBaseUrl()}/scoreboard/tournaments/${encodeURIComponent(stageId)}/matches/${encodeURIComponent(match.id)}/start`;
        const response = await fetch(url, {
          method: "POST",
          headers: token ? { Authorization: `Bearer ${token}`, "x-locale": locale } : {}
        });
        if (!response.ok) {
          setErrorMsg(tUmpire("liveError"));
          return;
        }
        const room = await response.json() as { sessionId: string };
        router.push(`/scoreboard/play/${encodeURIComponent(room.sessionId)}`);
        return;
      }
      const p1 = participants.find((p) => p.id === match.player1Id);
      const p2 = participants.find((p) => p.id === match.player2Id);
      const playerAIds =
        matchFormat === "DOUBLES" && p1?.partnerDisplayName
          ? [
              p1.userId ?? p1.leaguePlayerId ?? match.player1Id,
              p1.partnerUserId ?? p1.partnerPlayerId ?? `${p1.id}_partner`
            ]
          : [p1?.userId ?? p1?.leaguePlayerId ?? match.player1Id];
      const playerBIds =
        matchFormat === "DOUBLES" && p2?.partnerDisplayName
          ? [
              p2.userId ?? p2.leaguePlayerId ?? match.player2Id,
              p2.partnerUserId ?? p2.partnerPlayerId ?? `${p2.id}_partner`
            ]
          : [p2?.userId ?? p2?.leaguePlayerId ?? match.player2Id];

      const playerANames =
        matchFormat === "DOUBLES" && p1?.partnerDisplayName
          ? [p1.displayName, p1.partnerDisplayName]
          : [match.player1Name ?? "Player 1"];
      const playerBNames =
        matchFormat === "DOUBLES" && p2?.partnerDisplayName
          ? [p2.displayName, p2.partnerDisplayName]
          : [match.player2Name ?? "Player 2"];

      const sbRes = await fetch(`${getApiBaseUrl()}/scoreboard/sessions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-locale": locale,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          matchFormat,
          playerAIds,
          playerBIds,
          playerANames,
          playerBNames,
          bestOf: match.bestOfSets,
          isPrivate: false,
          tournamentMatchId: match.id
        })
      });

      if (!sbRes.ok) {
        setErrorMsg("Could not create live scoreboard session.");
        return;
      }

      const room = (await sbRes.json()) as { sessionId: string };
      const attachRes = await fetch(`${baseUrl}/scoreboard`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-locale": locale,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ scoreboardSessionId: room.sessionId })
      });

      if (attachRes.ok) {
        onUpdated((await attachRes.json()) as T);
      }
    } finally {
      setIsLaunchingScoreboard(false);
    }
  };

  const handleSyncScoreboard = async (resetDownstream = false) => {
    setIsSyncingScoreboard(true);
    setErrorMsg(null);
    try {
      const token = await getToken();
      const res = await fetch(`${baseUrl}/sync-scoreboard`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-locale": locale,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ resetDownstream })
      });

      if (res.status === 409) {
        const err = (await res.json().catch(() => null)) as {
          error?: { code?: string; details?: { affectedMatchIds?: string[] } };
        } | null;
        if (err?.error?.code === "BRACKET_DOWNSTREAM_MATCH_STARTED") {
          setDownstreamIds(err.error.details?.affectedMatchIds ?? ["downstream"]);
          return;
        }
      }

      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: { details?: { message?: string }; code?: string };
        } | null;
        setErrorMsg(
          err?.error?.details?.message ?? err?.error?.code ?? "Scoreboard sync failed"
        );
        return;
      }

      onUpdated((await res.json()) as T);
      onClose();
    } finally {
      setIsSyncingScoreboard(false);
    }
  };

  const fillQuickWin = (winnerSide: 1 | 2) => {
    setIsWalkover(false);
    setSetRows(
      Array.from({ length: setsToWin }, () => ({
        p1: winnerSide === 1 ? "11" : "6",
        p2: winnerSide === 2 ? "11" : "6"
      }))
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      data-testid="match-score-modal"
    >
      <Card className="max-h-full w-full max-w-lg space-y-4 overflow-y-auto p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-semibold text-foreground text-lg">
              {t("modalTitle")}
            </h3>
            <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="outline">
                {t("bestOfBadge", { n: match.bestOfSets })}
              </Badge>
              <span>
                {match.player1Name ?? t("tbdPlayer")} vs{" "}
                {match.player2Name ?? t("tbdPlayer")}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={t("cancel")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!isUmpire && hasBothPlayers && (match.status === "PENDING" || match.status === "IN_PROGRESS") &&
          <MatchUmpirePicker key={match.id} tournamentId={stageId} matchId={match.id}
            hasLiveRoom={Boolean(match.scoreboardSessionId)} onLiveClosed={onClose} />}
        {/* Live Scoreboard integration */}
        {isUmpire && hasBothPlayers && (
          <Button type="button" size="sm" variant="outline" disabled={isLaunchingScoreboard || isSaving}
            onClick={() => void handleLaunchScoreboard()} className="gap-1.5">
            <Radio className="h-3.5 w-3.5 text-rose-400" />
            {t(match.scoreboardSessionId ? "openScoreboardLink" : "launchScoreboardCta")}
          </Button>
        )}
        {!isUmpire && (hasBothPlayers ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/5 p-3">
            {!match.scoreboardSessionId ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isLaunchingScoreboard || !match.player1Id || !match.player2Id}
                onClick={() => void handleLaunchScoreboard()}
                className="gap-1.5"
                data-testid="launch-scoreboard-btn"
              >
                <Radio className="h-3.5 w-3.5 text-rose-400" />
                <span>{t("launchScoreboardCta")}</span>
              </Button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 w-full justify-between">
                <Link
                  href={`/scoreboard/play/${encodeURIComponent(match.scoreboardSessionId)}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                  data-testid="open-live-scoreboard-link"
                >
                  <Radio className="h-3.5 w-3.5 text-rose-400" />
                  <span>{t("openScoreboardLink")}</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isSyncingScoreboard}
                  onClick={() => void handleSyncScoreboard(false)}
                  className="gap-1.5"
                  data-testid="sync-scoreboard-btn"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>
                    {isSyncingScoreboard ? t("syncingScoreboard") : t("syncScoreboardCta")}
                  </span>
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 px-3 py-2.5 text-xs text-blue-100">
            {t("scheduleOnlyTbdHint")}
          </div>
        ))}

        {/* Optional Table Number & Match Time */}
        <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
          <div className="space-y-1.5">
            <label
              htmlFor="match-table-number-input"
              className="flex h-4 items-center text-xs font-medium leading-none text-muted-foreground"
            >
              {t("tableNumberLabel")}
            </label>
            <Input
              id="match-table-number-input"
              value={tableNumber}
              readOnly={isUmpire}
              onChange={(e) => setTableNumber(e.target.value)}
              maxLength={32}
              placeholder={t("tableNumberPlaceholder")}
              className="h-10"
              data-testid="match-table-number-input"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="match-time-input"
              className="flex h-4 items-center gap-1 text-xs font-medium leading-none text-muted-foreground"
            >
              <Clock className="h-3 w-3 shrink-0" />
              <span>{t("matchTimeLabel")}</span>
            </label>
            {isUmpire ? <Input id="match-time-input" value={match.matchTime ?? ""} readOnly /> : <DateTimePickerInput
              id="match-time-input"
              value={matchTime}
              onChange={setMatchTime}
              min={tournamentStartsAt ?? undefined}
              defaultDate={tournamentStartsAt ?? undefined}
              testId="match-time-input"
            />}
          </div>
        </div>

        {errorMsg ? (
          <div
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            data-testid="match-score-error"
          >
            {errorMsg}
          </div>
        ) : null}

        {downstreamIds ? (
          <div
            className="space-y-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-xs"
            data-testid="downstream-guard-alert"
          >
            <div className="flex items-center gap-1.5 font-semibold text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{t("downstreamWarningTitle")}</span>
            </div>
            <p className="text-amber-100/90">{t("downstreamWarningBody")}</p>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={isSaving || isSyncingScoreboard}
              onClick={() => void submitScore(true)}
              data-testid="confirm-reset-downstream-btn"
            >
              {t("resetDownstreamCta")}
            </Button>
          </div>
        ) : null}

        {hasBothPlayers ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={isWalkover}
                  onChange={(e) => setIsWalkover(e.target.checked)}
                  data-testid="match-walkover-checkbox"
                />
                <span>{t("walkoverToggle")}</span>
              </label>

              {!isWalkover ? (
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => fillQuickWin(1)}
                    className="h-7 px-2 text-xs"
                    data-testid="quick-win-p1-btn"
                  >
                    {setsToWin}-0 P1
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => fillQuickWin(2)}
                    className="h-7 px-2 text-xs"
                    data-testid="quick-win-p2-btn"
                  >
                    0-{setsToWin} P2
                  </Button>
                </div>
              ) : null}
            </div>

            {isWalkover ? (
              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("walkoverWinnerLabel")}
                </span>
                <select
                  value={walkoverWinnerId}
                  onChange={(e) => setWalkoverWinnerId(e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                  data-testid="walkover-winner-select"
                >
                  {match.player1Id ? (
                    <option value={match.player1Id}>
                      {match.player1Name ?? match.player1Id}
                    </option>
                  ) : null}
                  {match.player2Id ? (
                    <option value={match.player2Id}>
                      {match.player2Name ?? match.player2Id}
                    </option>
                  ) : null}
                </select>
              </label>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-[80px_1fr_1fr_40px] gap-2 text-[11px] font-medium text-muted-foreground">
                  <span />
                  <span className="truncate">{match.player1Name ?? "P1"}</span>
                  <span className="truncate">{match.player2Name ?? "P2"}</span>
                  <span />
                </div>
                {setRows.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-[80px_1fr_1fr_40px] items-center gap-2"
                  >
                    <span className="text-xs text-muted-foreground">
                      {t("setColumn", { num: idx + 1 })}
                    </span>
                    <Input
                      type="number"
                      min={0}
                      max={99}
                      value={row.p1}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSetRows((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, p1: val } : item))
                        );
                      }}
                      data-testid={`set-row-${idx}-p1`}
                    />
                    <Input
                      type="number"
                      min={0}
                      max={99}
                      value={row.p2}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSetRows((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, p2: val } : item))
                        );
                      }}
                      data-testid={`set-row-${idx}-p2`}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={setRows.length <= 1}
                      onClick={() =>
                        setSetRows((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={t("removeSetCta")}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}

                {setRows.length < match.bestOfSets ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSetRows((prev) => [...prev, { p1: "", p2: "" }])}
                    className="gap-1"
                    data-testid="add-set-row-btn"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t("addSetCta")}</span>
                  </Button>
                ) : null}
              </div>
            )}
          </>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border/60">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            {t("cancel")}
          </Button>
          {!isUmpire && (!hasBothPlayers || match.status === "PENDING" || match.status === "IN_PROGRESS") ? (
            <Button
              type="button"
              variant={hasBothPlayers ? "secondary" : "default"}
              size="sm"
              disabled={isSaving || isSavingSchedule}
              onClick={() => void submitScheduleOnly()}
              data-testid="save-match-schedule-btn"
            >
              {isSavingSchedule ? t("savingSchedule") : t("saveScheduleCta")}
            </Button>
          ) : null}
          {hasBothPlayers ? (
            <Button
              type="button"
              size="sm"
              disabled={isSaving || isSavingSchedule || isLaunchingScoreboard || (isUmpire && Boolean(match.scoreboardSessionId))}
              onClick={() => void submitScore(false)}
              className="gap-1.5"
              data-testid="save-match-score-btn"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{isSaving ? t("savingScore") : t("saveScoreCta")}</span>
            </Button>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
