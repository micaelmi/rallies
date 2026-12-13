"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Play, Plus, Settings2, Trash2, UserPlus, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import type {
  BestOfValue,
  LeaguePlayerWithHintsView,
  StageSetRules,
  TournamentBracketResponseView,
  TournamentFormat,
  TournamentSeedingMode
} from "./league-types";
import { UsernameAutocompleteInput } from "./username-autocomplete-input";

type ParticipantDraftRow = {
  leaguePlayerId: string;
  partnerPlayerId: string;
  seedNumber: string;
};

type TournamentSetupWizardProps = {
  bracket: TournamentBracketResponseView;
  leagueId: string;
  leaguePlayers: LeaguePlayerWithHintsView[];
  onUpdated: (next: TournamentBracketResponseView) => void;
  onPlayerCreated: (player: LeaguePlayerWithHintsView) => void;
};

export function TournamentSetupWizard({
  bracket,
  leagueId,
  leaguePlayers,
  onUpdated,
  onPlayerCreated
}: TournamentSetupWizardProps) {
  const t = useTranslations("leagues.bracket");
  const tLeagues = useTranslations("leagues");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();

  const isDoubles = bracket.category.matchFormat === "DOUBLES";
  const baseUrl = `${getApiBaseUrl()}/leagues/${encodeURIComponent(leagueId)}/stages/${encodeURIComponent(bracket.stage.id)}/categories/${encodeURIComponent(bracket.category.id)}/bracket`;

  const [format, setFormat] = useState<TournamentFormat>(
    bracket.config.format ?? "GROUPS_AND_KNOCKOUT"
  );
  const [seedingMode, setSeedingMode] = useState<TournamentSeedingMode>(
    bracket.config.seedingMode ?? "SEEDED_SNAKE"
  );
  const [playersPerGroup, setPlayersPerGroup] = useState(
    String(bracket.config.playersPerGroup ?? 3)
  );
  const [advancingPerGroup, setAdvancingPerGroup] = useState(
    String(bracket.config.advancingPerGroup ?? 2)
  );
  const [hasThirdPlaceMatch, setHasThirdPlaceMatch] = useState(
    bracket.config.hasThirdPlaceMatch
  );
  const [setRules, setSetRules] = useState<StageSetRules>(
    bracket.config.stageSetRules ?? {
      defaultBestOf: 5,
      groupStage: 3,
      knockout: 5,
      final: 5,
      thirdPlace: 3
    }
  );

  const [rows, setRows] = useState<ParticipantDraftRow[]>(() =>
    bracket.participants.map((p) => ({
      leaguePlayerId: p.leaguePlayerId,
      partnerPlayerId: p.partnerPlayerId ?? "",
      seedNumber: p.seedNumber !== null ? String(p.seedNumber) : ""
    }))
  );

  const [addPlayerId, setAddPlayerId] = useState("");
  const [addPartnerId, setAddPartnerId] = useState("");
  const [addSeed, setAddSeed] = useState("");

  // Inline quick-create player
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [quickClub, setQuickClub] = useState("");
  const [quickUsername, setQuickUsername] = useState("");
  const [isCreatingPlayer, setIsCreatingPlayer] = useState(false);

  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isSavingParticipants, setIsSavingParticipants] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setFormat(bracket.config.format ?? "GROUPS_AND_KNOCKOUT");
    setSeedingMode(bracket.config.seedingMode ?? "SEEDED_SNAKE");
    setPlayersPerGroup(String(bracket.config.playersPerGroup ?? 3));
    setAdvancingPerGroup(String(bracket.config.advancingPerGroup ?? 2));
    setHasThirdPlaceMatch(bracket.config.hasThirdPlaceMatch);
    setSetRules(bracket.config.stageSetRules);
    setRows(
      bracket.participants.map((p) => ({
        leaguePlayerId: p.leaguePlayerId,
        partnerPlayerId: p.partnerPlayerId ?? "",
        seedNumber: p.seedNumber !== null ? String(p.seedNumber) : ""
      }))
    );
  }, [bracket]);

  const usedPlayerIds = new Set<string>();
  for (const r of rows) {
    usedPlayerIds.add(r.leaguePlayerId);
    if (r.partnerPlayerId) usedPlayerIds.add(r.partnerPlayerId);
  }

  const buildConfigPayload = () => ({
    format,
    seedingMode,
    hasThirdPlaceMatch:
      format === "ROUND_ROBIN_ONLY" ? false : hasThirdPlaceMatch,
    playersPerGroup:
      format === "SINGLE_ELIMINATION" ? null : Math.max(2, Number(playersPerGroup) || 3),
    advancingPerGroup:
      format === "GROUPS_AND_KNOCKOUT"
        ? Math.max(1, Number(advancingPerGroup) || 2)
        : null,
    stageSetRules: setRules
  });

  const buildParticipantsPayload = () => ({
    participants: rows.map((r) => ({
      leaguePlayerId: r.leaguePlayerId,
      ...(isDoubles && r.partnerPlayerId ? { partnerPlayerId: r.partnerPlayerId } : {}),
      ...(r.seedNumber.trim() ? { seedNumber: Number(r.seedNumber) } : { seedNumber: null })
    }))
  });

  const handleSaveConfig = async (): Promise<boolean> => {
    setIsSavingConfig(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const token = await getToken();
      const res = await fetch(`${baseUrl}/config`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-locale": locale,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(buildConfigPayload())
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: { details?: { message?: string }; code?: string };
        } | null;
        setErrorMsg(err?.error?.details?.message ?? err?.error?.code ?? "Error");
        return false;
      }
      onUpdated((await res.json()) as TournamentBracketResponseView);
      setSuccessMsg(t("saveConfigCta"));
      return true;
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleSaveParticipants = async (
    overrideRows?: ParticipantDraftRow[]
  ): Promise<boolean> => {
    const targetRows = overrideRows ?? rows;
    setIsSavingParticipants(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const token = await getToken();
      const res = await fetch(`${baseUrl}/participants`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-locale": locale,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          participants: targetRows.map((r) => ({
            leaguePlayerId: r.leaguePlayerId,
            ...(isDoubles && r.partnerPlayerId
              ? { partnerPlayerId: r.partnerPlayerId }
              : {}),
            ...(r.seedNumber.trim()
              ? { seedNumber: Number(r.seedNumber) }
              : { seedNumber: null })
          }))
        })
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: { details?: { message?: string }; code?: string };
        } | null;
        setErrorMsg(err?.error?.details?.message ?? err?.error?.code ?? "Error");
        return false;
      }
      onUpdated((await res.json()) as TournamentBracketResponseView);
      return true;
    } finally {
      setIsSavingParticipants(false);
    }
  };

  const handleAddParticipant = () => {
    if (!addPlayerId) return;
    if (isDoubles && (!addPartnerId || addPartnerId === addPlayerId)) return;
    const nextRows = [
      ...rows,
      {
        leaguePlayerId: addPlayerId,
        partnerPlayerId: isDoubles ? addPartnerId : "",
        seedNumber: addSeed.trim()
      }
    ];
    setRows(nextRows);
    setAddPlayerId("");
    setAddPartnerId("");
    setAddSeed("");
  };

  const handleQuickCreatePlayer = async () => {
    if (!quickName.trim()) return;
    setIsCreatingPlayer(true);
    setErrorMsg(null);
    try {
      const token = await getToken();
      const cleanUser = quickUsername.trim().replace(/^@+/, "");
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(leagueId)}/players`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            displayName: quickName.trim(),
            ...(quickClub.trim() ? { clubName: quickClub.trim() } : {}),
            ...(cleanUser ? { username: cleanUser } : {})
          })
        }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: { details?: { message?: string }; code?: string };
        } | null;
        setErrorMsg(err?.error?.details?.message ?? err?.error?.code ?? "Error");
        return;
      }
      const created = (await res.json()) as LeaguePlayerWithHintsView;
      onPlayerCreated({ ...created, potentialDuplicates: [] });
      if (!isDoubles) {
        setRows((prev) => [
          ...prev,
          { leaguePlayerId: created.id, partnerPlayerId: "", seedNumber: "" }
        ]);
      } else {
        setAddPlayerId(created.id);
      }
      setQuickName("");
      setQuickClub("");
      setQuickUsername("");
      setShowQuickAdd(false);
    } finally {
      setIsCreatingPlayer(false);
    }
  };

  const handleGenerateDraw = async () => {
    setIsGenerating(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const token = await getToken();
      const headers = {
        "Content-Type": "application/json",
        "x-locale": locale,
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      };

      // Persist latest config & participants cleanly first
      const cfgRes = await fetch(`${baseUrl}/config`, {
        method: "PUT",
        headers,
        body: JSON.stringify(buildConfigPayload())
      });
      if (!cfgRes.ok) {
        const err = (await cfgRes.json().catch(() => null)) as {
          error?: { details?: { message?: string }; code?: string };
        } | null;
        setErrorMsg(err?.error?.details?.message ?? err?.error?.code ?? "Config error");
        return;
      }

      const partRes = await fetch(`${baseUrl}/participants`, {
        method: "PUT",
        headers,
        body: JSON.stringify(buildParticipantsPayload())
      });
      if (!partRes.ok) {
        const err = (await partRes.json().catch(() => null)) as {
          error?: { details?: { message?: string }; code?: string };
        } | null;
        setErrorMsg(
          err?.error?.details?.message ?? err?.error?.code ?? "Participants error"
        );
        return;
      }

      const genRes = await fetch(`${baseUrl}/generate`, {
        method: "POST",
        headers,
        body: JSON.stringify({})
      });
      if (!genRes.ok) {
        const err = (await genRes.json().catch(() => null)) as {
          error?: { details?: { message?: string }; code?: string };
        } | null;
        setErrorMsg(err?.error?.details?.message ?? err?.error?.code ?? "Generate error");
        return;
      }

      onUpdated((await genRes.json()) as TournamentBracketResponseView);
    } finally {
      setIsGenerating(false);
    }
  };

  const bestOfChoices: BestOfValue[] = [1, 3, 5, 7];

  return (
    <Card className="p-5 sm:p-6 space-y-6" data-testid="tournament-setup-wizard">
      <div>
        <h3 className="flex items-center gap-2 font-semibold text-foreground text-lg">
          <Settings2 className="h-5 w-5 text-primary" />
          <span>{t("wizardTitle")}</span>
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">{t("wizardSubtitle")}</p>
      </div>

      {errorMsg ? (
        <div
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          data-testid="wizard-error-banner"
        >
          {errorMsg}
        </div>
      ) : null}

      {successMsg ? (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      ) : null}

      {/* Step 1: Format & Set Rules */}
      <div className="space-y-4 rounded-xl border border-border/80 bg-muted/15 p-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-semibold text-sm text-foreground">
            {t("stepFormatTitle")}
          </h4>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isSavingConfig}
            onClick={() => void handleSaveConfig()}
            data-testid="wizard-save-config-btn"
          >
            {isSavingConfig ? t("savingConfig") : t("saveConfigCta")}
          </Button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">
              {t("formatLabel")}
            </span>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as TournamentFormat)}
              className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
              data-testid="wizard-format-select"
            >
              <option value="GROUPS_AND_KNOCKOUT">
                {t("formatGroupsKnockout")}
              </option>
              <option value="SINGLE_ELIMINATION">
                {t("formatSingleElimination")}
              </option>
              <option value="ROUND_ROBIN_ONLY">{t("formatRoundRobinOnly")}</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">
              {t("seedingLabel")}
            </span>
            <select
              value={seedingMode}
              onChange={(e) =>
                setSeedingMode(e.target.value as TournamentSeedingMode)
              }
              className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
              data-testid="wizard-seeding-select"
            >
              <option value="SEEDED_SNAKE">{t("seedingSnake")}</option>
              <option value="RANDOM">{t("seedingRandom")}</option>
            </select>
          </label>

          {format !== "SINGLE_ELIMINATION" ? (
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("playersPerGroupLabel")}
              </span>
              <Input
                type="number"
                min={2}
                max={16}
                value={playersPerGroup}
                onChange={(e) => setPlayersPerGroup(e.target.value)}
                data-testid="wizard-ppg-input"
              />
            </label>
          ) : null}

          {format === "GROUPS_AND_KNOCKOUT" ? (
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("advancingPerGroupLabel")}
              </span>
              <Input
                type="number"
                min={1}
                max={8}
                value={advancingPerGroup}
                onChange={(e) => setAdvancingPerGroup(e.target.value)}
                data-testid="wizard-apg-input"
              />
            </label>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {format !== "SINGLE_ELIMINATION" ? (
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("setsGroupLabel")}
              </span>
              <select
                value={setRules.groupStage ?? setRules.defaultBestOf}
                onChange={(e) =>
                  setSetRules((prev) => ({
                    ...prev,
                    groupStage: Number(e.target.value) as BestOfValue
                  }))
                }
                className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                data-testid="wizard-sets-group-select"
              >
                {bestOfChoices.map((n) => (
                  <option key={n} value={n}>
                    {t("bestOfOption", { n })}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {format !== "ROUND_ROBIN_ONLY" ? (
            <>
              <label className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("setsKnockoutLabel")}
                </span>
                <select
                  value={setRules.knockout ?? setRules.defaultBestOf}
                  onChange={(e) =>
                    setSetRules((prev) => ({
                      ...prev,
                      knockout: Number(e.target.value) as BestOfValue
                    }))
                  }
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                  data-testid="wizard-sets-knockout-select"
                >
                  {bestOfChoices.map((n) => (
                    <option key={n} value={n}>
                      {t("bestOfOption", { n })}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("setsFinalLabel")}
                </span>
                <select
                  value={setRules.final ?? setRules.knockout ?? setRules.defaultBestOf}
                  onChange={(e) =>
                    setSetRules((prev) => ({
                      ...prev,
                      final: Number(e.target.value) as BestOfValue
                    }))
                  }
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                  data-testid="wizard-sets-final-select"
                >
                  {bestOfChoices.map((n) => (
                    <option key={n} value={n}>
                      {t("bestOfOption", { n })}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex flex-col justify-end gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={hasThirdPlaceMatch}
                    onChange={(e) => setHasThirdPlaceMatch(e.target.checked)}
                    data-testid="wizard-third-place-checkbox"
                  />
                  <span>{t("thirdPlaceToggle")}</span>
                </label>
                {hasThirdPlaceMatch ? (
                  <select
                    value={setRules.thirdPlace ?? 3}
                    onChange={(e) =>
                      setSetRules((prev) => ({
                        ...prev,
                        thirdPlace: Number(e.target.value) as BestOfValue
                      }))
                    }
                    className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                    data-testid="wizard-sets-third-select"
                  >
                    {bestOfChoices.map((n) => (
                      <option key={n} value={n}>
                        {t("bestOfOption", { n })}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Step 2: Participants & Seeds */}
      <div className="space-y-4 rounded-xl border border-border/80 bg-muted/15 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-2 font-semibold text-sm text-foreground">
            <Users className="h-4 w-4 text-primary" />
            <span>{t("stepParticipantsTitle")}</span>
            <Badge variant="secondary">{rows.length}</Badge>
          </h4>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setShowQuickAdd((prev) => !prev)}
              data-testid="wizard-quick-add-toggle"
              className="gap-1.5"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>{t("quickAddLeaguePlayerTitle")}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isSavingParticipants}
              onClick={() => void handleSaveParticipants()}
              data-testid="wizard-save-participants-btn"
            >
              {t("saveParticipantsCta", { count: rows.length })}
            </Button>
          </div>
        </div>

        {showQuickAdd ? (
          <div className="grid gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
            <Input
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
              placeholder={tLeagues("quickCreatePlayerName")}
              data-testid="wizard-quick-player-name"
            />
            <Input
              value={quickClub}
              onChange={(e) => setQuickClub(e.target.value)}
              placeholder={tLeagues("quickCreatePlayerClub")}
              data-testid="wizard-quick-player-club"
            />
            <UsernameAutocompleteInput
              value={quickUsername}
              onChange={setQuickUsername}
              testIdPrefix="wizard-quick-player-username"
            />
            <Button
              type="button"
              size="sm"
              disabled={isCreatingPlayer || !quickName.trim()}
              onClick={() => void handleQuickCreatePlayer()}
              data-testid="wizard-quick-player-save-btn"
            >
              {t("addParticipantCta")}
            </Button>
          </div>
        ) : null}

        <div className="flex flex-wrap items-end gap-2">
          <select
            value={addPlayerId}
            onChange={(e) => setAddPlayerId(e.target.value)}
            className="flex h-9 min-w-[200px] flex-1 rounded-lg border border-input bg-background px-2.5 text-sm"
            data-testid="wizard-add-player-select"
          >
            <option value="">{t("selectPlayerAdd")}</option>
            {leaguePlayers.map((p) => (
              <option
                key={p.id}
                value={p.id}
                disabled={usedPlayerIds.has(p.id) || (isDoubles && p.id === addPartnerId)}
              >
                {p.displayName}
                {p.clubName ? ` (${p.clubName})` : ""}
              </option>
            ))}
          </select>

          {isDoubles ? (
            <select
              value={addPartnerId}
              onChange={(e) => setAddPartnerId(e.target.value)}
              className="flex h-9 min-w-[200px] flex-1 rounded-lg border border-input bg-background px-2.5 text-sm"
              data-testid="wizard-add-partner-select"
            >
              <option value="">{tLeagues("selectPartnerPlaceholder")}</option>
              {leaguePlayers.map((p) => (
                <option
                  key={p.id}
                  value={p.id}
                  disabled={usedPlayerIds.has(p.id) || p.id === addPlayerId}
                >
                  {p.displayName}
                  {p.clubName ? ` (${p.clubName})` : ""}
                </option>
              ))}
            </select>
          ) : null}

          <Input
            type="number"
            min={1}
            max={999}
            value={addSeed}
            onChange={(e) => setAddSeed(e.target.value)}
            placeholder={t("seedInputPlaceholder")}
            className="w-28 h-9"
            data-testid="wizard-add-seed-input"
          />

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!addPlayerId || (isDoubles && (!addPartnerId || addPartnerId === addPlayerId))}
            onClick={handleAddParticipant}
            className="shrink-0 gap-1.5 whitespace-nowrap"
            data-testid="wizard-add-participant-btn"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>{t("addParticipantCta")}</span>
          </Button>
        </div>

        <div className="space-y-1.5" data-testid="wizard-participants-list">
          {rows.map((row, idx) => {
            const p1 = leaguePlayers.find((lp) => lp.id === row.leaguePlayerId);
            const p2 = row.partnerPlayerId
              ? leaguePlayers.find((lp) => lp.id === row.partnerPlayerId)
              : null;
            return (
              <div
                key={row.leaguePlayerId}
                data-testid={`wizard-participant-row-${row.leaguePlayerId}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-card/70 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-medium text-foreground">
                    {p1?.displayName ?? row.leaguePlayerId}
                    {p2 ? ` / ${p2.displayName}` : ""}
                  </span>
                  {p1?.clubName ? (
                    <span className="ml-1.5 text-muted-foreground">
                      ({p1.clubName})
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={1}
                    max={999}
                    value={row.seedNumber}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRows((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, seedNumber: val } : item
                        )
                      );
                    }}
                    placeholder={t("seedInputPlaceholder")}
                    className="h-7 w-24 text-xs"
                    data-testid={`wizard-participant-seed-${row.leaguePlayerId}`}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setRows((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="h-7 px-2 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Step 3: Generate */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="text-xs text-muted-foreground">
          {t("stepGenerateTitle")}
        </span>
        <Button
          type="button"
          disabled={isGenerating || rows.length < 2}
          onClick={() => void handleGenerateDraw()}
          className="gap-2"
          data-testid="wizard-generate-draw-btn"
        >
          <Play className="h-4 w-4" />
          <span>
            {isGenerating ? t("generatingDraw") : t("generateDrawCta")}
          </span>
        </Button>
      </div>
    </Card>
  );
}
