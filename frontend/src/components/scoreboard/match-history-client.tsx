"use client";

import { useEffect, useState } from "react";
import { Archive, Calendar, History, Play, Trophy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { ConfirmDeleteModal } from "@/components/shared/confirm-delete-modal";
import { MascotLottie } from "@/components/shared/mascot-lottie";
import { tactileButtonClasses } from "@/components/shared/tactile-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { getApiBaseUrl } from "@/lib/api/config";
import {
  formatTeamLabel,
  summarizeMatchHistory,
  type MatchHistoryItemView,
  type PaginatedMatchHistoryView
} from "./scoreboard-utils";

export function MatchHistoryClient() {
  const t = useTranslations("scoreboard");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();

  const [items, setItems] = useState<MatchHistoryItemView[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingArchiveMatch, setPendingArchiveMatch] =
    useState<MatchHistoryItemView | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadHistory() {
      try {
        const token = await getToken();
        const headers: Record<string, string> = {};
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
        const response = await fetch(`${getApiBaseUrl()}/scoreboard/history?page=1&limit=20`, {
          headers
        });
        if (!response.ok) {
          if (active) setErrorMessage(t("unknownError"));
          return;
        }
        const data = (await response.json()) as PaginatedMatchHistoryView;
        if (active) {
          setItems(data.items ?? []);
        }
      } catch {
        if (active) setErrorMessage(t("unknownError"));
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadHistory();
    return () => {
      active = false;
    };
  }, [getToken, t]);

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short"
  });

  async function handleConfirmArchive() {
    if (!pendingArchiveMatch || isArchiving) {
      return;
    }
    setIsArchiving(true);
    setErrorMessage(null);
    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch(
        `${getApiBaseUrl()}/scoreboard/history/${encodeURIComponent(pendingArchiveMatch.id)}/archive`,
        {
          method: "POST",
          headers
        }
      );
      if (!res.ok) {
        setErrorMessage(t("unknownError"));
        return;
      }
      const archivedId = pendingArchiveMatch.id;
      setItems((prev) => prev.filter((item) => item.id !== archivedId));
      setPendingArchiveMatch(null);
    } catch {
      setErrorMessage(t("unknownError"));
    } finally {
      setIsArchiving(false);
    }
  }

  const pendingArchiveLabel = pendingArchiveMatch
    ? `${formatTeamLabel(
        summarizeMatchHistory(pendingArchiveMatch).teamANames,
        t("sideADefault")
      )} vs ${formatTeamLabel(
        summarizeMatchHistory(pendingArchiveMatch).teamBNames,
        t("sideBDefault")
      )}`
    : "";

  return (
    <div className="space-y-6">
      <ConfirmDeleteModal
        open={Boolean(pendingArchiveMatch)}
        title={t("archiveMatchConfirmTitle")}
        description={t("archiveMatchConfirmDescription")}
        targetName={pendingArchiveLabel}
        cancelLabel={t("archiveMatchCancel")}
        confirmLabel={t("archiveMatchConfirmAction")}
        deletingLabel={t("archivingMatch")}
        isDeleting={isArchiving}
        onCancel={() => !isArchiving && setPendingArchiveMatch(null)}
        onConfirm={handleConfirmArchive}
      />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight text-foreground">
            <History className="h-7 w-7 text-brand-lime [.light_&]:text-brand-lime-ink" />
            {t("historyTitle")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("historyDescription")}</p>
        </div>

        <Link href="/scoreboard" className={tactileButtonClasses("blue", "default", "gap-2 self-start")}>
          <Play className="h-4 w-4" />
          {t("startMatch")}
        </Link>
      </div>

      {errorMessage ? (
        <p className="rounded-xl border border-destructive/40 bg-card px-4 py-2 text-sm text-destructive">
          {errorMessage}
        </p>
      ) : null}

      {loading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Loading...</div>
      ) : items.length === 0 ? (
        <Card className="border-dashed p-8 text-center">
          <CardContent className="flex flex-col items-center p-0">
            <MascotLottie variant="emptyTable" alt={t("historyTitle")} className="mb-3 h-24 w-24" />
            <p className="text-sm font-medium text-muted-foreground">{t("historyEmpty")}</p>
            <Link href="/scoreboard" className={tactileButtonClasses("blue", "sm", "mt-4")}>
              {t("backToLobby")}
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2" data-testid="match-history-list">
          {items.map((match) => {
            const summary = summarizeMatchHistory(match);
            const teamA = formatTeamLabel(summary.teamANames, t("sideADefault"));
            const teamB = formatTeamLabel(summary.teamBNames, t("sideBDefault"));
            const games = match.games ?? [];

            return (
              <Card key={match.id} data-testid={`history-card-${match.id}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline">
                      {match.format === "DOUBLES" ? t("doubles") : t("singles")}
                    </Badge>
                    <div className="flex items-center gap-2">
                      <CardDescription className="flex items-center gap-1 text-xs tabular-nums">
                        <Calendar className="h-3.5 w-3.5" />
                        {dateFormatter.format(new Date(match.createdAt))}
                      </CardDescription>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        aria-label={t("archiveMatch")}
                        title={t("archiveMatch")}
                        onClick={() => setPendingArchiveMatch(match)}
                        data-testid={`archive-match-btn-${match.id}`}
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted p-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold text-foreground">
                        <span className="truncate">{teamA}</span>
                        {summary.winner === "A" ? (
                          <Badge className="bg-emerald-600 text-[10px] text-white">
                            <Trophy className="mr-1 h-2.5 w-2.5" />
                            {t("winnerTag")}
                          </Badge>
                        ) : null}
                      </div>
                      <div className="text-xs text-muted-foreground">{t("vs")}</div>
                      <div className="flex items-center gap-1.5 font-semibold text-foreground">
                        <span className="truncate">{teamB}</span>
                        {summary.winner === "B" ? (
                          <Badge className="bg-emerald-600 text-[10px] text-white">
                            <Trophy className="mr-1 h-2.5 w-2.5" />
                            {t("winnerTag")}
                          </Badge>
                        ) : null}
                      </div>
                    </div>

                    <div className="font-display text-right text-4xl font-extrabold tabular-nums text-foreground">
                      {summary.finalScoreA} - {summary.finalScoreB}
                    </div>
                  </div>

                  {games.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {games.map((game) => (
                        <Badge key={game.gameNumber} variant="secondary" className="font-display text-sm tabular-nums">
                          S{game.gameNumber}: {game.team1Points}-{game.team2Points}
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
