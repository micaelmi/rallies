"use client";

import React, { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Coins,
  ExternalLink,
  GitMerge,
  Layers,
  Link2,
  Plus,
  RefreshCw,
  Unlink,
  UserPlus,
  Users
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { dispatchWalletUpdated } from "@/components/wallet/wallet-balance-badge";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
import { UsernameAutocompleteInput } from "./username-autocomplete-input";
import {
  TOURNAMENT_CREATE_COIN_COST,
  type LeagueDetailView,
  type LeagueMatchFormat,
  type LeaguePlayerWithHintsView,
  type MergeConflictResolution,
  type MergePreviewView,
  type TournamentMode
} from "./league-types";

type OrganizerSetupPanelProps = {
  league: LeagueDetailView;
  players: LeaguePlayerWithHintsView[];
  selectedSeasonId: string;
  onRefreshLeague: () => Promise<void>;
};

export function OrganizerSetupPanel({
  league,
  players,
  selectedSeasonId,
  onRefreshLeague
}: OrganizerSetupPanelProps) {
  const t = useTranslations("leagues");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();

  const activeSeason =
    league.seasons.find((s) => s.id === selectedSeasonId) ??
    league.seasons[0] ??
    null;

  // Billing renewal state
  const [isRenewing, setIsRenewing] = useState(false);
  const [billingMessage, setBillingMessage] = useState<string | null>(null);
  const [billingInsufficient, setBillingInsufficient] = useState(false);

  // Season & category state
  const [newSeasonName, setNewSeasonName] = useState("");
  const [catCode, setCatCode] = useState("");
  const [catName, setCatName] = useState("");
  const [catFormat, setCatFormat] = useState<LeagueMatchFormat>("SINGLES");
  const [catAwardsPrizes, setCatAwardsPrizes] = useState(true);

  // Stage creation state
  const [stageNumber, setStageNumber] = useState(
    String((league.stages.length || 0) + 1)
  );
  const [stageName, setStageName] = useState("");
  const [stageLocation, setStageLocation] = useState("");
  const [stageStartsAt, setStageStartsAt] = useState("2026-08-15T09:00");
  const [stageMode, setStageMode] = useState<TournamentMode>("MANUAL_RESULTS");
  const [isCreatingStage, setIsCreatingStage] = useState(false);
  const [stageFeedback, setStageFeedback] = useState<string | null>(null);
  const [stageInsufficient, setStageInsufficient] = useState(false);

  // Canonical roster & linking state
  const [newPlayerName, setNewPlayerName] = useState("");
  const [newPlayerClub, setNewPlayerClub] = useState("");
  const [newPlayerUsername, setNewPlayerUsername] = useState("");
  const [isCreatingPlayer, setIsCreatingPlayer] = useState(false);
  const [inviteUsernames, setInviteUsernames] = useState<Record<string, string>>(
    {}
  );
  const [busyPlayerId, setBusyPlayerId] = useState<string | null>(null);
  const [rosterFeedback, setRosterFeedback] = useState<string | null>(null);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [alreadyLinkedConflict, setAlreadyLinkedConflict] = useState<{
    sourcePlayerId: string | null;
    existingPlayerId: string;
    existingPlayerName: string;
    username: string;
  } | null>(null);

  // Player merge state
  const [sourcePlayerId, setSourcePlayerId] = useState("");
  const [targetPlayerId, setTargetPlayerId] = useState("");
  const [mergePreview, setMergePreview] = useState<MergePreviewView | null>(null);
  const [conflictResolution, setConflictResolution] =
    useState<MergeConflictResolution>("KEEP_HIGHER_POINTS");
  const [isPreviewingMerge, setIsPreviewingMerge] = useState(false);
  const [isMerging, setIsMerging] = useState(false);
  const [mergeFeedback, setMergeFeedback] = useState<string | null>(null);

  const syncWalletBadge = async (token: string | null) => {
    const balRes = await fetch(`${getApiBaseUrl()}/wallet/balance`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      cache: "no-store"
    }).catch(() => null);
    if (balRes?.ok) {
      const data = (await balRes.json()) as { balance: number };
      dispatchWalletUpdated(data.balance);
    }
  };

  const handleRenewLeague = async () => {
    setIsRenewing(true);
    setBillingMessage(null);
    setBillingInsufficient(false);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/renew`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ idempotencyKey: crypto.randomUUID() })
        }
      );
      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as {
          error?: { code?: string };
        } | null;
        if (res.status === 402 || payload?.error?.code === "INSUFFICIENT_BALANCE") {
          setBillingInsufficient(true);
        }
        return;
      }
      setBillingMessage(t("renewSuccess"));
      await syncWalletBadge(token);
      await onRefreshLeague();
    } finally {
      setIsRenewing(false);
    }
  };

  const handleCreateSeason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSeasonName.trim()) return;
    const token = await getToken();
    const res = await fetch(
      `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/seasons`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-locale": locale,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ name: newSeasonName.trim(), isActive: true })
      }
    );
    if (res.ok) {
      setNewSeasonName("");
      await onRefreshLeague();
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSeason || !catCode.trim() || !catName.trim()) return;
    const token = await getToken();
    const res = await fetch(
      `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/seasons/${encodeURIComponent(activeSeason.id)}/categories`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-locale": locale,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          code: catCode.trim().toUpperCase(),
          name: catName.trim(),
          displayOrder: activeSeason.categories.length + 1,
          awardsYearEndPrizes: catAwardsPrizes,
          matchFormat: catFormat
        })
      }
    );
    if (res.ok) {
      setCatCode("");
      setCatName("");
      await onRefreshLeague();
    }
  };

  const handleCreateStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSeason || !stageName.trim()) return;
    setIsCreatingStage(true);
    setStageFeedback(null);
    setStageInsufficient(false);

    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/stages`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            seasonId: activeSeason.id,
            ...(stageNumber ? { stageNumber: Number(stageNumber) } : {}),
            name: stageName.trim(),
            ...(stageLocation.trim() ? { location: stageLocation.trim() } : {}),
            startsAt: new Date(stageStartsAt).toISOString(),
            mode: stageMode,
            idempotencyKey: crypto.randomUUID()
          })
        }
      );

      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as {
          error?: { code?: string };
        } | null;
        if (res.status === 402 || payload?.error?.code === "INSUFFICIENT_BALANCE") {
          setStageInsufficient(true);
        }
        return;
      }

      setStageName("");
      setStageLocation("");
      setStageFeedback(t("stageCreatedSuccess"));
      await syncWalletBadge(token);
      await onRefreshLeague();
    } finally {
      setIsCreatingStage(false);
    }
  };

  const handlePreviewMerge = async (
    overrideSourceId?: string,
    overrideTargetId?: string
  ) => {
    const srcId = overrideSourceId ?? sourcePlayerId;
    const tgtId = overrideTargetId ?? targetPlayerId;
    if (!srcId || !tgtId || srcId === tgtId) {
      return;
    }
    setIsPreviewingMerge(true);
    setMergeFeedback(null);
    try {
      const token = await getToken();
      const params = new URLSearchParams({
        sourcePlayerId: srcId,
        targetPlayerId: tgtId
      });
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/players/merge-preview?${params.toString()}`,
        {
          headers: {
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          cache: "no-store"
        }
      );
      if (res.ok) {
        const preview = (await res.json()) as MergePreviewView;
        setMergePreview(preview);
      }
    } finally {
      setIsPreviewingMerge(false);
    }
  };

  const applyAlreadyLinkedConflict = (
    currentPlayerId: string | null,
    payload: {
      error?: {
        code?: string;
        details?: {
          existingPlayerId?: string;
          existingPlayerName?: string;
          username?: string;
          message?: string;
        };
      };
    } | null
  ) => {
    if (
      payload?.error?.code === "LEAGUE_PLAYER_USER_ALREADY_LINKED" &&
      payload.error.details?.existingPlayerId
    ) {
      setAlreadyLinkedConflict({
        sourcePlayerId: currentPlayerId,
        existingPlayerId: payload.error.details.existingPlayerId,
        existingPlayerName:
          payload.error.details.existingPlayerName ??
          payload.error.details.existingPlayerId,
        username: payload.error.details.username ?? ""
      });
      return;
    }
    setRosterError(
      payload?.error?.details?.message ?? payload?.error?.code ?? "Request failed"
    );
  };

  const handleCreatePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlayerName.trim()) return;
    setIsCreatingPlayer(true);
    setRosterFeedback(null);
    setRosterError(null);
    setAlreadyLinkedConflict(null);
    try {
      const token = await getToken();
      const cleanUser = newPlayerUsername.trim().replace(/^@+/, "");
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/players`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            displayName: newPlayerName.trim(),
            ...(newPlayerClub.trim() ? { clubName: newPlayerClub.trim() } : {}),
            ...(cleanUser ? { username: cleanUser } : {})
          })
        }
      );

      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as Parameters<
          typeof applyAlreadyLinkedConflict
        >[1];
        applyAlreadyLinkedConflict(null, payload);
        return;
      }

      setNewPlayerName("");
      setNewPlayerClub("");
      setNewPlayerUsername("");
      setRosterFeedback(
        cleanUser
          ? t("inviteSentSuccess", { username: cleanUser })
          : t("playerCreatedSuccess")
      );
      await onRefreshLeague();
    } finally {
      setIsCreatingPlayer(false);
    }
  };

  const handleInvitePlayer = async (playerId: string) => {
    const cleanUser = (inviteUsernames[playerId] ?? "").trim().replace(/^@+/, "");
    if (!cleanUser) return;
    setBusyPlayerId(playerId);
    setRosterFeedback(null);
    setRosterError(null);
    setAlreadyLinkedConflict(null);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/players/${encodeURIComponent(playerId)}/invite`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ username: cleanUser })
        }
      );

      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as Parameters<
          typeof applyAlreadyLinkedConflict
        >[1];
        applyAlreadyLinkedConflict(playerId, payload);
        return;
      }

      setInviteUsernames((prev) => ({ ...prev, [playerId]: "" }));
      setRosterFeedback(t("inviteSentSuccess", { username: cleanUser }));
      await onRefreshLeague();
    } finally {
      setBusyPlayerId(null);
    }
  };

  const handleUnlinkPlayer = async (playerId: string) => {
    setBusyPlayerId(playerId);
    setRosterFeedback(null);
    setRosterError(null);
    setAlreadyLinkedConflict(null);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/players/${encodeURIComponent(playerId)}/link`,
        {
          method: "DELETE",
          headers: {
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          }
        }
      );
      if (res.ok) {
        setRosterFeedback(t("unlinkSuccess"));
        await onRefreshLeague();
      }
    } finally {
      setBusyPlayerId(null);
    }
  };

  const handlePrepareMergeFromConflict = async () => {
    if (!alreadyLinkedConflict) return;
    const tgtId = alreadyLinkedConflict.existingPlayerId;
    const srcId = alreadyLinkedConflict.sourcePlayerId ?? sourcePlayerId;
    setTargetPlayerId(tgtId);
    if (srcId && srcId !== tgtId) {
      setSourcePlayerId(srcId);
      setAlreadyLinkedConflict(null);
      await handlePreviewMerge(srcId, tgtId);
    } else {
      setAlreadyLinkedConflict(null);
    }
  };

  const handleConfirmMerge = async () => {
    if (!sourcePlayerId || !targetPlayerId || sourcePlayerId === targetPlayerId) {
      return;
    }
    setIsMerging(true);
    setMergeFeedback(null);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/players/merge`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            sourcePlayerId,
            targetPlayerId,
            conflictResolution
          })
        }
      );
      if (res.ok) {
        const result = (await res.json()) as {
          reassignedCount: number;
          resolvedConflictsCount: number;
        };
        setMergeFeedback(
          t("mergeSuccess", {
            reassigned: result.reassignedCount,
            resolved: result.resolvedConflictsCount
          })
        );
        setMergePreview(null);
        setSourcePlayerId("");
        setTargetPlayerId("");
        await onRefreshLeague();
      }
    } finally {
      setIsMerging(false);
    }
  };

  const dateFormatter = new Intl.DateTimeFormat(
    locale === "pt-BR" ? "pt-BR" : "en-US",
    { dateStyle: "medium" }
  );

  return (
    <div className="space-y-6" data-testid="organizer-setup-panel">
      {/* Billing & Renewal Card */}
      <Card className="p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Coins className="h-4 w-4 text-primary" />
            <h3 className="font-semibold text-foreground text-base">
              {t("organizerBillingTitle")}
            </h3>
            <Badge
              variant={
                league.billingStatus === "ACTIVE" ? "success" : "destructive"
              }
            >
              {league.billingStatus === "ACTIVE"
                ? t("billingActive")
                : t("billingExpired")}
            </Badge>
          </div>
          {league.billingExpiresAt ? (
            <p className="text-xs text-muted-foreground">
              {t("billingExpiresOn", {
                date: dateFormatter.format(new Date(league.billingExpiresAt))
              })}
            </p>
          ) : null}
          {billingMessage ? (
            <p className="text-xs text-emerald-300">{billingMessage}</p>
          ) : null}
          {billingInsufficient ? (
            <p className="text-xs text-destructive">
              {t("insufficientCoins")}{" "}
              <Link href="/wallet" className="underline">
                {t("goToWallet")}
              </Link>
            </p>
          ) : null}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isRenewing}
          onClick={() => void handleRenewLeague()}
          data-testid="renew-league-btn"
          className="gap-1.5"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{isRenewing ? t("renewing") : t("renewCta")}</span>
        </Button>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Seasons & Categories */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-primary" />
            <h3 className="font-semibold text-foreground text-base">
              {t("seasonsAndCategoriesTitle")}
            </h3>
          </div>

          <form onSubmit={handleCreateSeason} className="flex gap-2">
            <Input
              value={newSeasonName}
              onChange={(e) => setNewSeasonName(e.target.value)}
              placeholder={t("newSeasonPlaceholder")}
              className="flex-1"
            />
            <Button type="submit" size="sm" variant="outline">
              <Plus className="h-3.5 w-3.5 mr-1" />
              {t("addSeason")}
            </Button>
          </form>

          {activeSeason ? (
            <form
              onSubmit={handleCreateCategory}
              className="space-y-3 rounded-lg border border-border/80 bg-muted/20 p-3"
            >
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  required
                  value={catCode}
                  onChange={(e) => setCatCode(e.target.value)}
                  placeholder={t("categoryCodePlaceholder")}
                  data-testid="new-category-code-input"
                />
                <Input
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder={t("categoryNamePlaceholder")}
                  data-testid="new-category-name-input"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <select
                  value={catFormat}
                  onChange={(e) =>
                    setCatFormat(e.target.value as LeagueMatchFormat)
                  }
                  className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs"
                  data-testid="new-category-format-select"
                >
                  <option value="SINGLES">{t("formatSingles")}</option>
                  <option value="DOUBLES">{t("formatDoubles")}</option>
                </select>
                <label className="inline-flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={catAwardsPrizes}
                    onChange={(e) => setCatAwardsPrizes(e.target.checked)}
                  />
                  <span>{t("awardsPrizesLabel")}</span>
                </label>
                <Button
                  type="submit"
                  size="sm"
                  data-testid="add-category-btn"
                >
                  {t("addCategory")}
                </Button>
              </div>
            </form>
          ) : null}

          <div className="space-y-1.5">
            {activeSeason?.categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-foreground">
                    {cat.name}
                  </span>{" "}
                  <span className="text-muted-foreground">({cat.code})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge variant="outline">
                    {cat.matchFormat === "DOUBLES"
                      ? t("formatDoubles")
                      : t("formatSingles")}
                  </Badge>
                  {!cat.awardsYearEndPrizes ? (
                    <Badge variant="secondary">No Prizes</Badge>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Stages Creation (100 coins) */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary" />
              <h3 className="font-semibold text-foreground text-base">
                {t("stagesTitle")}
              </h3>
            </div>
            <Badge variant="outline">
              {TOURNAMENT_CREATE_COIN_COST} {t("pointsUnit").replace("pts", "Coins")}
            </Badge>
          </div>

          <p className="text-xs text-muted-foreground">
            {t("stageCostNotice")}
          </p>

          {stageInsufficient ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              <span>{t("insufficientCoins")}</span>
              <Link
                href="/wallet"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                {t("goToWallet")}
              </Link>
            </div>
          ) : null}

          {stageFeedback ? (
            <div
              className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-xs text-emerald-300"
              data-testid="stage-created-banner"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{stageFeedback}</span>
            </div>
          ) : null}

          <form onSubmit={handleCreateStage} className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-[90px_1fr]">
              <Input
                type="number"
                min={1}
                value={stageNumber}
                onChange={(e) => setStageNumber(e.target.value)}
                placeholder="#"
                data-testid="create-stage-number-input"
              />
              <Input
                required
                minLength={2}
                value={stageName}
                onChange={(e) => setStageName(e.target.value)}
                placeholder={t("stageNamePlaceholder")}
                data-testid="create-stage-name-input"
              />
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <Input
                value={stageLocation}
                onChange={(e) => setStageLocation(e.target.value)}
                placeholder={t("stageLocationPlaceholder")}
              />
              <Input
                type="datetime-local"
                required
                value={stageStartsAt}
                onChange={(e) => setStageStartsAt(e.target.value)}
              />
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("stageModeLabel")}
              </span>
              <select
                value={stageMode}
                onChange={(e) => setStageMode(e.target.value as TournamentMode)}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                data-testid="create-stage-mode-select"
              >
                <option value="MANUAL_RESULTS">{t("stageModeManual")}</option>
                <option value="MANAGED_BRACKET">
                  {t("stageModeManagedBracket")}
                </option>
              </select>
            </label>

            <Button
              type="submit"
              size="sm"
              disabled={isCreatingStage || !activeSeason}
              data-testid="create-stage-submit-btn"
            >
              {isCreatingStage ? t("creatingStage") : t("createStageSubmit")}
            </Button>
          </form>
        </Card>
      </div>

      {/* Roster & Merge Players */}
      <Card className="p-5 space-y-4" data-testid="organizer-merge-card">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              <h3 className="font-semibold text-foreground text-base">
                {t("rosterTitle")}
              </h3>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("rosterSubtitle")}
            </p>
          </div>
          <Badge variant="secondary">{players.length}</Badge>
        </div>

        <form
          onSubmit={handleCreatePlayer}
          className="grid gap-2 rounded-xl border border-border/80 bg-muted/15 p-3.5 sm:grid-cols-[1.2fr_1fr_1.2fr_auto] sm:items-end"
          data-testid="add-roster-player-form"
        >
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              {t("playerNameLabel")}
            </span>
            <Input
              required
              value={newPlayerName}
              onChange={(e) => setNewPlayerName(e.target.value)}
              placeholder={t("quickCreatePlayerName")}
              data-testid="roster-new-player-name-input"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              {t("playerClubLabel")}
            </span>
            <Input
              value={newPlayerClub}
              onChange={(e) => setNewPlayerClub(e.target.value)}
              placeholder={t("quickCreatePlayerClub")}
              data-testid="roster-new-player-club-input"
            />
          </label>
          <div className="space-y-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              {t("usernameAutocompleteLabel")}
            </span>
            <UsernameAutocompleteInput
              value={newPlayerUsername}
              onChange={setNewPlayerUsername}
              testIdPrefix="roster-new-player-username"
            />
          </div>
          <Button
            type="submit"
            size="sm"
            disabled={isCreatingPlayer || !newPlayerName.trim()}
            className="gap-1.5"
            data-testid="roster-add-player-btn"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>
              {isCreatingPlayer ? t("creatingPlayer") : t("createPlayerSubmit")}
            </span>
          </Button>
        </form>

        {rosterFeedback ? (
          <div
            className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300"
            data-testid="roster-feedback-banner"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{rosterFeedback}</span>
          </div>
        ) : null}

        {rosterError ? (
          <div
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            data-testid="roster-error-banner"
          >
            {rosterError}
          </div>
        ) : null}

        {alreadyLinkedConflict ? (
          <div
            className="flex flex-col gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
            data-testid="already-linked-alert"
          >
            <div className="space-y-0.5">
              <p className="font-semibold text-amber-200">
                {t("alreadyLinkedTitle")}
              </p>
              <p className="text-amber-100/90">
                {t("alreadyLinkedDescription", {
                  username: alreadyLinkedConflict.username,
                  existingName: alreadyLinkedConflict.existingPlayerName
                })}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handlePrepareMergeFromConflict()}
              data-testid="prepare-merge-from-conflict-btn"
              className="shrink-0 gap-1.5"
            >
              <GitMerge className="h-3.5 w-3.5" />
              <span>{t("prepareMergeAction")}</span>
            </Button>
          </div>
        ) : null}

        <div className="space-y-2" data-testid="canonical-roster-list">
          {players.map((player) => {
            const isBusy = busyPlayerId === player.id;
            const inviteInput = inviteUsernames[player.id] ?? "";
            const canInvite =
              player.linkStatus === "UNLINKED" ||
              player.linkStatus === "DECLINED";
            const canUnlink =
              player.linkStatus === "PENDING" ||
              player.linkStatus === "ACCEPTED";

            return (
              <div
                key={player.id}
                data-testid={`roster-player-row-${player.id}`}
                className="flex flex-col gap-2.5 rounded-lg border border-border/70 bg-card/60 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-sm text-foreground">
                      {player.displayName}
                    </span>
                    {player.clubName ? (
                      <span className="text-xs text-muted-foreground">
                        ({player.clubName})
                      </span>
                    ) : null}
                    <Badge
                      variant={
                        player.linkStatus === "ACCEPTED"
                          ? "default"
                          : player.linkStatus === "PENDING"
                            ? "secondary"
                            : "outline"
                      }
                      className="text-[11px]"
                      data-testid={`roster-status-badge-${player.id}`}
                    >
                      {t(`linkStatus.${player.linkStatus}`)}
                    </Badge>
                    {player.linkedUsername ? (
                      <Link
                        href={`/profiles/${encodeURIComponent(player.linkedUsername)}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                        data-testid={`roster-linked-username-${player.id}`}
                      >
                        <span>@{player.linkedUsername}</span>
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canInvite ? (
                    <>
                      <UsernameAutocompleteInput
                        value={inviteInput}
                        onChange={(val) =>
                          setInviteUsernames((prev) => ({
                            ...prev,
                            [player.id]: val
                          }))
                        }
                        disabled={isBusy}
                        testIdPrefix={`roster-invite-${player.id}`}
                        className="w-48"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy || !inviteInput.trim()}
                        onClick={() => void handleInvitePlayer(player.id)}
                        className="gap-1.5"
                        data-testid={`roster-invite-btn-${player.id}`}
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        <span>
                          {isBusy
                            ? t("invitingProfile")
                            : player.linkStatus === "DECLINED"
                              ? t("reinviteProfile")
                              : t("inviteProfile")}
                        </span>
                      </Button>
                    </>
                  ) : null}

                  {canUnlink ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={isBusy}
                      onClick={() => void handleUnlinkPlayer(player.id)}
                      className="gap-1.5 text-muted-foreground hover:text-destructive"
                      data-testid={`roster-unlink-btn-${player.id}`}
                    >
                      <Unlink className="h-3.5 w-3.5" />
                      <span>
                        {isBusy ? t("unlinkingProfile") : t("unlinkProfile")}
                      </span>
                    </Button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid gap-4 rounded-xl border border-border/80 bg-muted/20 p-4">
          <div className="flex items-center gap-2">
            <GitMerge className="h-4 w-4 text-primary" />
            <h4 className="font-semibold text-sm">{t("mergePlayersTitle")}</h4>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-xs font-medium">
                {t("mergeSourceLabel")}
              </span>
              <select
                value={sourcePlayerId}
                onChange={(e) => {
                  setSourcePlayerId(e.target.value);
                  setMergePreview(null);
                }}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                data-testid="merge-source-select"
              >
                <option value="">{t("selectPlayerPlaceholder")}</option>
                {players.map((p) => (
                  <option
                    key={p.id}
                    value={p.id}
                    disabled={p.id === targetPlayerId}
                  >
                    {p.displayName}
                    {p.clubName ? ` (${p.clubName})` : ""}
                    {p.potentialDuplicates.length > 0 ? " ⚠" : ""}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs font-medium">
                {t("mergeTargetLabel")}
              </span>
              <select
                value={targetPlayerId}
                onChange={(e) => {
                  setTargetPlayerId(e.target.value);
                  setMergePreview(null);
                }}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                data-testid="merge-target-select"
              >
                <option value="">{t("selectPlayerPlaceholder")}</option>
                {players.map((p) => (
                  <option
                    key={p.id}
                    value={p.id}
                    disabled={p.id === sourcePlayerId}
                  >
                    {p.displayName}
                    {p.clubName ? ` (${p.clubName})` : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={
                !sourcePlayerId ||
                !targetPlayerId ||
                sourcePlayerId === targetPlayerId ||
                isPreviewingMerge
              }
              onClick={() => void handlePreviewMerge()}
              data-testid="preview-merge-btn"
            >
              {t("previewMergeCta")}
            </Button>
          </div>

          {mergePreview ? (
            <div
              className="space-y-3 rounded-lg border border-primary/30 bg-card/80 p-3 text-xs"
              data-testid="merge-preview-box"
            >
              <p className="font-medium text-foreground">
                {t("mergePreviewSummary", {
                  sourceCount: mergePreview.sourceResultCount,
                  targetCount: mergePreview.targetResultCount
                })}
              </p>

              {mergePreview.conflicts.length === 0 ? (
                <p className="text-emerald-300">{t("mergeNoConflicts")}</p>
              ) : (
                <div className="space-y-2">
                  <p className="font-medium text-amber-300">
                    {t("mergeConflictsFound", {
                      count: mergePreview.conflicts.length
                    })}
                  </p>
                  <ul className="space-y-1 text-muted-foreground">
                    {mergePreview.conflicts.map((c) => (
                      <li key={c.tournamentCategoryEntryId}>
                        {c.tournamentName} · {c.categoryName}: Source #
                        {c.sourcePlacement} ({c.sourcePoints} pts) vs Target #
                        {c.targetPlacement} ({c.targetPoints} pts)
                      </li>
                    ))}
                  </ul>
                  <label className="block space-y-1 pt-1">
                    <span className="font-medium text-foreground">
                      {t("mergeConflictStrategyLabel")}
                    </span>
                    <select
                      value={conflictResolution}
                      onChange={(e) =>
                        setConflictResolution(
                          e.target.value as MergeConflictResolution
                        )
                      }
                      className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                      data-testid="merge-strategy-select"
                    >
                      <option value="KEEP_HIGHER_POINTS">
                        {t("strategyKeepHigher")}
                      </option>
                      <option value="KEEP_TARGET">
                        {t("strategyKeepTarget")}
                      </option>
                    </select>
                  </label>
                </div>
              )}

              <Button
                type="button"
                size="sm"
                disabled={isMerging}
                onClick={() => void handleConfirmMerge()}
                data-testid="confirm-merge-btn"
              >
                {isMerging ? t("mergingPlayers") : t("confirmMergeCta")}
              </Button>
            </div>
          ) : null}

          {mergeFeedback ? (
            <div
              className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300"
              data-testid="merge-success-banner"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{mergeFeedback}</span>
            </div>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
