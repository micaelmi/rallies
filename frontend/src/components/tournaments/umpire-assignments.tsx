"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { TournamentMatchScoreModal, type ScoreModalMatch } from "@/components/leagues/tournament-match-score-modal";
import type { LeagueMatchFormat } from "@/components/leagues/league-types";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Button } from "@/components/ui/button";
import { getApiBaseUrl } from "@/lib/api/config";
import { ArrowLeft, CalendarClock, MapPin, Swords, Trophy } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { useLocale } from "next-intl";

type Assignment = {
  tournament: { id: string; name: string };
  match: ScoreModalMatch;
  matchFormat: LeagueMatchFormat;
  revision: number;
};

export function UmpireAssignments({ tournamentId }: { tournamentId?: string }) {
  const getToken = useOptionalAuthToken();
  const t = useTranslations("matchUmpire");
  const tTournaments = useTranslations("tournaments");
  const router = useRouter();
  const locale = useLocale();
  const [items, setItems] = useState<Assignment[]>([]);
  const [selected, setSelected] = useState<Assignment | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async (offset = 0) => {
    if (!tournamentId) {
      setItems([]);
      setHasMore(false);
      setBusy(false);
      return;
    }
    setBusy(true);
    setError(false);
    try {
      const token = await getToken();
      if (!token) return;
      const params = new URLSearchParams({ offset: String(offset) });
      if (tournamentId) params.set("tournamentId", tournamentId);
      const response = await fetch(`${getApiBaseUrl()}/tournaments/me/umpire-assignments?${params}`, {
        headers: { Authorization: `Bearer ${token}` }, cache: "no-store"
      });
      if (!response.ok) throw new Error("Assignment lookup failed");
      const data = await response.json() as { items: Assignment[]; hasMore: boolean };
      setItems((existing) => offset ? [...existing, ...data.items] : data.items);
      setHasMore(data.hasMore);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }, [getToken, tournamentId]);
  useEffect(() => { void load(); }, [load]);

  return (
    <div className="space-y-6">
      <button type="button" onClick={() => window.history.length > 1 ? router.back() : router.push("/tournaments")}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />{tTournaments("back")}
      </button>
      <div>
        <h1 className="text-2xl font-bold">{t("assignments")}</h1>
        {items[0] && <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground"><Trophy className="h-4 w-4 text-primary" />{items[0].tournament.name}</p>}
      </div>
      {error && <p role="alert">{t("loadError")}</p>}
      {!busy && !error && !items.length && <p>{t("empty")}</p>}
      <ul className="grid gap-4 md:grid-cols-2">
        {items.map((item) => <li key={item.match.id}
          className="flex flex-col gap-4 rounded-xl border border-primary/25 bg-gradient-to-br from-primary/10 via-card to-card p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="rounded-lg bg-primary/15 p-2 text-primary"><Swords className="h-5 w-5" /></span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-primary">{item.tournament.name}</p>
              <p className="mt-1 font-semibold">{item.match.player1Name} <span className="text-muted-foreground">vs</span> {item.match.player2Name}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            {item.match.tableNumber && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" />{t("table", { number: item.match.tableNumber })}</span>}
            {item.match.matchTime && <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-4 w-4" />{formatMatchTime(item.match.matchTime, locale)}</span>}
          </div>
          <Button className="self-start" onClick={() => setSelected(item)}>{t("openMatch")}</Button>
        </li>)}
      </ul>
      {hasMore && <Button disabled={busy} onClick={() => void load(items.length)}>{t("more")}</Button>}
      {selected && <TournamentMatchScoreModal
        key={selected.match.id} leagueId="" stageId={selected.tournament.id} categoryId=""
        matchFormat={selected.matchFormat} match={selected.match} participants={[]}
        umpireRevision={selected.revision} onUpdated={() => {}}
        onClose={() => { setSelected(null); void load(); }}
        onUmpireSaved={() => { setSelected(null); void load(); }}
      />}
    </div>
  );
}

function formatMatchTime(value: string, locale: string) {
  if (/^\d{1,2}:\d{2}$/.test(value)) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(date);
}
