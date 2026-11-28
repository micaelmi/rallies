"use client";

import { useEffect, useState } from "react";
import { Calendar, History, Play, Trophy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight text-foreground">
            <History className="h-7 w-7 text-primary" />
            {t("historyTitle")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("historyDescription")}</p>
        </div>

        <Link href="/scoreboard" className={buttonVariants({ variant: "default", className: "gap-2 self-start" })}>
          <Play className="h-4 w-4" />
          {t("startMatch")}
        </Link>
      </div>

      {errorMessage ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {errorMessage}
        </p>
      ) : null}

      {loading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Loading...</div>
      ) : items.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("historyEmpty")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Link href="/scoreboard" className={buttonVariants({ variant: "outline" })}>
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
                    <CardDescription className="flex items-center gap-1 text-xs">
                      <Calendar className="h-3.5 w-3.5" />
                      {dateFormatter.format(new Date(match.createdAt))}
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-3">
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

                    <div className="text-right font-mono text-3xl font-black tabular-nums text-foreground">
                      {summary.finalScoreA} - {summary.finalScoreB}
                    </div>
                  </div>

                  {games.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {games.map((game) => (
                        <Badge key={game.gameNumber} variant="secondary" className="font-mono text-xs">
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
