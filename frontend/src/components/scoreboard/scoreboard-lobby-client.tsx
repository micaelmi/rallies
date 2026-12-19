"use client";

import { useState, type FormEvent } from "react";
import { History, Lock, Play, Radio, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import {
  dispatchWalletUpdated,
  WALLET_UPDATED_EVENT
} from "@/components/wallet/wallet-balance-badge";
import { TactileButton, tactileButtonClasses } from "@/components/shared/tactile-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import type { BestOfSets, EphemeralRoomView, MatchFormat } from "./scoreboard-utils";

function parsePlayerNames(raw: string, fallback: string, isDoubles: boolean): string[] {
  const parts = raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return isDoubles ? [`${fallback} 1`, `${fallback} 2`] : [fallback];
  }
  if (isDoubles && parts.length === 1) {
    return [parts[0], `${parts[0]} (2)`];
  }
  return parts.slice(0, isDoubles ? 2 : 1);
}

export function ScoreboardLobbyClient() {
  const t = useTranslations("scoreboard");
  const router = useRouter();
  const getToken = useOptionalAuthToken();

  const [matchFormat, setMatchFormat] = useState<MatchFormat>("SINGLES");
  const [bestOf, setBestOf] = useState<BestOfSets>(5);
  const [playerAInput, setPlayerAInput] = useState("");
  const [playerBInput, setPlayerBInput] = useState("");
  const [isPrivate, setIsPrivate] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [insufficientCoins, setInsufficientCoins] = useState(false);

  const [watchSessionId, setWatchSessionId] = useState("");

  async function handleCreateMatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setInsufficientCoins(false);
    setIsSubmitting(true);

    try {
      const token = await getToken();
      const headers: Record<string, string> = {
        "Content-Type": "application/json"
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const isDoubles = matchFormat === "DOUBLES";
      const playerANames = parsePlayerNames(playerAInput, t("sideADefault"), isDoubles);
      const playerBNames = parsePlayerNames(playerBInput, t("sideBDefault"), isDoubles);

      const playerAIds = isDoubles ? ["player_a_1", "player_a_2"] : ["player_a_1"];
      const playerBIds = isDoubles ? ["player_b_1", "player_b_2"] : ["player_b_1"];

      const response = await fetch(`${getApiBaseUrl()}/scoreboard/sessions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          matchFormat,
          bestOf,
          playerAIds,
          playerBIds,
          playerANames,
          playerBNames,
          isPrivate,
          ...(!isPrivate ? { idempotencyKey: crypto.randomUUID() } : {})
        })
      });

      if (!response.ok) {
        if (response.status === 409) {
          setInsufficientCoins(true);
          setErrorMessage(t("insufficientCoinsBroadcast"));
        } else {
          setErrorMessage(t("unknownError"));
        }
        return;
      }

      if (!isPrivate) {
        const balanceRes = await fetch(`${getApiBaseUrl()}/wallet/balance`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          cache: "no-store"
        }).catch(() => null);
        if (balanceRes?.ok) {
          const data = (await balanceRes.json().catch(() => null)) as {
            balance?: number;
          } | null;
          if (typeof data?.balance === "number") {
            dispatchWalletUpdated(data.balance);
          } else {
            window.dispatchEvent(new Event(WALLET_UPDATED_EVENT));
          }
        } else {
          window.dispatchEvent(new Event(WALLET_UPDATED_EVENT));
        }
      }

      const room = (await response.json()) as EphemeralRoomView;
      router.push(`/scoreboard/play/${room.sessionId}`);
    } catch {
      setErrorMessage(t("unknownError"));
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleJoinWatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = watchSessionId.trim();
    if (!trimmed) {
      return;
    }
    router.push(`/scoreboard/watch/${encodeURIComponent(trimmed)}`);
  }

  return (
    <div className="space-y-8">
      <Card className="relative overflow-hidden border-border bg-card p-6 sm:p-8">
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">{t("lobbyTitle")}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t("lobbyDescription")}</p>
          </div>
          <Link
            href="/profiles/history"
            className={tactileButtonClasses("slate", "default", "gap-2 self-start")}
          >
            <History className="h-4 w-4" />
            {t("matchHistoryLink")}
          </Link>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="relative overflow-hidden lg:col-span-2">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#2563EB] via-sky-400 to-emerald-400" />
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Play className="h-5 w-5 text-primary" />
              {t("createSectionTitle")}
            </CardTitle>
            <CardDescription>{t("createSectionDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateMatch} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <span className="text-sm font-medium text-foreground">{t("matchFormatLabel")}</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(["SINGLES", "DOUBLES"] as const).map((format) => (
                      <Button
                        key={format}
                        type="button"
                        variant={matchFormat === format ? "default" : "outline"}
                        onClick={() => setMatchFormat(format)}
                        className="justify-center gap-1.5"
                      >
                        <Users className="h-4 w-4" />
                        {format === "SINGLES" ? t("singles") : t("doubles")}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-sm font-medium text-foreground">{t("bestOfLabel")}</span>
                  <div className="grid grid-cols-4 gap-2">
                    {([1, 3, 5, 7] as const).map((count) => (
                      <Button
                        key={count}
                        type="button"
                        variant={bestOf === count ? "default" : "outline"}
                        onClick={() => setBestOf(count)}
                      >
                        {count}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="text-sm font-medium text-foreground">{t("playerALabel")}</span>
                  <Input
                    value={playerAInput}
                    onChange={(event) => setPlayerAInput(event.target.value)}
                    placeholder={t("playerAPlaceholder")}
                    data-testid="input-player-a"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-sm font-medium text-foreground">{t("playerBLabel")}</span>
                  <Input
                    value={playerBInput}
                    onChange={(event) => setPlayerBInput(event.target.value)}
                    placeholder={t("playerBPlaceholder")}
                    data-testid="input-player-b"
                  />
                </label>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-muted p-3">
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(event) => {
                    setIsPrivate(event.target.checked);
                    setInsufficientCoins(false);
                    setErrorMessage(null);
                  }}
                  className="mt-1 h-4 w-4 accent-primary"
                  data-testid="private-session-checkbox"
                />
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                    <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                    {t("privateRoomLabel")}
                  </div>
                  <p className="text-xs text-muted-foreground">{t("privateRoomHint")}</p>
                </div>
              </label>

              {!isPrivate ? (
                <div
                  className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200"
                  data-testid="public-broadcast-cost-notice"
                >
                  <Radio className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <p>{t("publicBroadcastCreateNotice")}</p>
                </div>
              ) : null}

              {errorMessage ? (
                <div className="space-y-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  <p>{errorMessage}</p>
                  {insufficientCoins ? (
                    <Link
                      href="/wallet"
                      className="inline-flex items-center font-semibold underline hover:opacity-90"
                    >
                      {t("goToWallet")}
                    </Link>
                  ) : null}
                </div>
              ) : null}

              <TactileButton
                type="submit"
                tone="blue"
                size="lg"
                disabled={isSubmitting}
                className="w-full sm:w-auto"
                data-testid="start-match-btn"
              >
                <Play className="h-4 w-4" />
                <span>{isSubmitting ? t("startingMatch") : t("startMatch")}</span>
              </TactileButton>
            </form>
          </CardContent>
        </Card>

        <Card className="relative h-fit overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 to-teal-500" />
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Radio className="h-5 w-5 text-emerald-500" />
              {t("watchSessionTitle")}
            </CardTitle>
            <div className="pt-1">
              <Badge variant="outline">{t("spectatorsPublicBadge")}</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleJoinWatch} className="space-y-3">
              <Input
                value={watchSessionId}
                onChange={(event) => setWatchSessionId(event.target.value)}
                placeholder={t("watchSessionPlaceholder")}
                data-testid="input-watch-session"
              />
              <TactileButton type="submit" tone="emerald" className="w-full">
                {t("joinWatch")}
              </TactileButton>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
