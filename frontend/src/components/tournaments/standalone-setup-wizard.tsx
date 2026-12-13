"use client";

import React, { useEffect, useState } from "react";
import { Play, Plus, Settings2, Trash2, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type {
  BestOfValue,
  StageSetRules,
  TournamentFormat,
  TournamentSeedingMode
} from "@/components/leagues/league-types";
import { UsernameAutocompleteInput } from "@/components/leagues/username-autocomplete-input";
import { getApiBaseUrl } from "@/lib/api/config";
import type { StandaloneBracketResponseView } from "./tournament-types";

type GuestParticipantDraft = {
  displayName: string;
  clubName: string;
  username: string;
  partnerDisplayName: string;
  partnerClubName: string;
  partnerUsername: string;
  seedNumber: string;
};

type StandaloneSetupWizardProps = {
  bracket: StandaloneBracketResponseView;
  tournamentId: string;
  onUpdated: (next: StandaloneBracketResponseView) => void;
};

export function StandaloneSetupWizard({
  bracket,
  tournamentId,
  onUpdated
}: StandaloneSetupWizardProps) {
  const t = useTranslations("leagues.bracket");
  const tTournaments = useTranslations("tournaments");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();

  const isDoubles = bracket.category.matchFormat === "DOUBLES";
  const baseUrl = `${getApiBaseUrl()}/tournaments/${encodeURIComponent(tournamentId)}/categories/${encodeURIComponent(bracket.category.id)}/bracket`;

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

  const [rows, setRows] = useState<GuestParticipantDraft[]>(() =>
    bracket.participants.map((p) => ({
      displayName: p.displayName,
      clubName: p.clubName ?? "",
      username: p.linkedUsername ?? "",
      partnerDisplayName: p.partnerDisplayName ?? "",
      partnerClubName: "",
      partnerUsername: p.partnerLinkedUsername ?? "",
      seedNumber: p.seedNumber !== null ? String(p.seedNumber) : ""
    }))
  );

  const [addName, setAddName] = useState("");
  const [addClub, setAddClub] = useState("");
  const [addUsername, setAddUsername] = useState("");
  const [addPartnerName, setAddPartnerName] = useState("");
  const [addPartnerClub, setAddPartnerClub] = useState("");
  const [addPartnerUsername, setAddPartnerUsername] = useState("");
  const [addSeed, setAddSeed] = useState("");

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
        displayName: p.displayName,
        clubName: p.clubName ?? "",
        username: p.linkedUsername ?? "",
        partnerDisplayName: p.partnerDisplayName ?? "",
        partnerClubName: "",
        partnerUsername: p.partnerLinkedUsername ?? "",
        seedNumber: p.seedNumber !== null ? String(p.seedNumber) : ""
      }))
    );
  }, [bracket]);

  const buildConfigPayload = () => ({
    format,
    seedingMode,
    hasThirdPlaceMatch:
      format === "ROUND_ROBIN_ONLY" ? false : hasThirdPlaceMatch,
    playersPerGroup:
      format === "SINGLE_ELIMINATION"
        ? null
        : Math.max(2, Number(playersPerGroup) || 3),
    advancingPerGroup:
      format === "GROUPS_AND_KNOCKOUT"
        ? Math.max(1, Number(advancingPerGroup) || 2)
        : null,
    stageSetRules: setRules
  });

  const buildParticipantsPayload = (targetRows: GuestParticipantDraft[]) => ({
    participants: targetRows.map((r) => {
      const normalizedUsername = r.username.trim().replace(/^@+/, "");
      const normalizedPartnerUsername = r.partnerUsername
        .trim()
        .replace(/^@+/, "");
      return {
        displayName: r.displayName.trim(),
        clubName: r.clubName.trim() || null,
        ...(normalizedUsername ? { username: normalizedUsername } : {}),
        ...(isDoubles && r.partnerDisplayName.trim()
          ? {
              partnerDisplayName: r.partnerDisplayName.trim(),
              partnerClubName: r.partnerClubName.trim() || null,
              ...(normalizedPartnerUsername
                ? { partnerUsername: normalizedPartnerUsername }
                : {})
            }
          : {}),
        seedNumber: r.seedNumber.trim() ? Number(r.seedNumber) : null
      };
    })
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
      onUpdated((await res.json()) as StandaloneBracketResponseView);
      setSuccessMsg(t("saveConfigCta"));
      return true;
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleSaveParticipants = async (
    overrideRows?: GuestParticipantDraft[]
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
        body: JSON.stringify(buildParticipantsPayload(targetRows))
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: { details?: { message?: string }; code?: string };
        } | null;
        setErrorMsg(err?.error?.details?.message ?? err?.error?.code ?? "Error");
        return false;
      }
      onUpdated((await res.json()) as StandaloneBracketResponseView);
      return true;
    } finally {
      setIsSavingParticipants(false);
    }
  };

  const handleAddParticipant = () => {
    if (!addName.trim()) return;
    if (isDoubles && !addPartnerName.trim()) return;
    const nextRows = [
      ...rows,
      {
        displayName: addName.trim(),
        clubName: addClub.trim(),
        username: addUsername.trim().replace(/^@+/, ""),
        partnerDisplayName: isDoubles ? addPartnerName.trim() : "",
        partnerClubName: isDoubles ? addPartnerClub.trim() : "",
        partnerUsername: isDoubles
          ? addPartnerUsername.trim().replace(/^@+/, "")
          : "",
        seedNumber: addSeed.trim()
      }
    ];
    setRows(nextRows);
    setAddName("");
    setAddClub("");
    setAddUsername("");
    setAddPartnerName("");
    setAddPartnerClub("");
    setAddPartnerUsername("");
    setAddSeed("");
  };

  const handleRemoveRow = (idx: number) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleGenerate = async () => {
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

      const cfgRes = await fetch(`${baseUrl}/config`, {
        method: "PUT",
        headers,
        body: JSON.stringify(buildConfigPayload())
      });
      if (!cfgRes.ok) {
        const err = (await cfgRes.json().catch(() => null)) as {
          error?: { details?: { message?: string }; code?: string };
        } | null;
        setErrorMsg(err?.error?.details?.message ?? err?.error?.code ?? "Error");
        return;
      }

      const partRes = await fetch(`${baseUrl}/participants`, {
        method: "PUT",
        headers,
        body: JSON.stringify(buildParticipantsPayload(rows))
      });
      if (!partRes.ok) {
        const err = (await partRes.json().catch(() => null)) as {
          error?: { details?: { message?: string }; code?: string };
        } | null;
        setErrorMsg(err?.error?.details?.message ?? err?.error?.code ?? "Error");
        return;
      }

      const res = await fetch(`${baseUrl}/generate`, {
        method: "POST",
        headers,
        body: JSON.stringify({})
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: { details?: { message?: string }; code?: string };
        } | null;
        setErrorMsg(err?.error?.details?.message ?? err?.error?.code ?? "Error");
        return;
      }
      onUpdated((await res.json()) as StandaloneBracketResponseView);
    } finally {
      setIsGenerating(false);
    }
  };

  const bestOfValues: BestOfValue[] = [1, 3, 5, 7];

  return (
    <Card
      className="space-y-6 border-border/70 bg-card/85 p-6"
      data-testid="standalone-setup-wizard"
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-semibold text-foreground text-base">
            <Settings2 className="h-4 w-4 text-primary" />
            {tTournaments("wizardTitle")}
          </h3>
          <Badge variant="outline">{bracket.category.code}</Badge>
        </div>
        <p className="text-muted-foreground text-sm">
          {tTournaments("wizardSubtitle")}
        </p>
      </div>

      {/* Step 1: Format & Best-Of Rules */}
      <div className="space-y-4 rounded-xl border border-border/60 bg-muted/20 p-4">
        <h4 className="font-medium text-foreground text-sm">
          {t("stepFormatTitle")}
        </h4>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="font-medium text-muted-foreground text-xs">
              {t("formatLabel")}
            </label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as TournamentFormat)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
              data-testid="standalone-format-select"
            >
              <option value="GROUPS_AND_KNOCKOUT">
                {t("formatGroupsKnockout")}
              </option>
              <option value="SINGLE_ELIMINATION">
                {t("formatSingleElimination")}
              </option>
              <option value="ROUND_ROBIN_ONLY">
                {t("formatRoundRobinOnly")}
              </option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="font-medium text-muted-foreground text-xs">
              {t("seedingLabel")}
            </label>
            <select
              value={seedingMode}
              onChange={(e) =>
                setSeedingMode(e.target.value as TournamentSeedingMode)
              }
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
              data-testid="standalone-seeding-select"
            >
              <option value="SEEDED_SNAKE">{t("seedingSnake")}</option>
              <option value="RANDOM">{t("seedingRandom")}</option>
            </select>
          </div>
        </div>

        {format !== "SINGLE_ELIMINATION" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="font-medium text-muted-foreground text-xs">
                {t("playersPerGroupLabel")}
              </label>
              <Input
                type="number"
                min={2}
                max={16}
                value={playersPerGroup}
                onChange={(e) => setPlayersPerGroup(e.target.value)}
                data-testid="standalone-players-per-group-input"
              />
            </div>

            {format === "GROUPS_AND_KNOCKOUT" ? (
              <div className="space-y-1.5">
                <label className="font-medium text-muted-foreground text-xs">
                  {t("advancingPerGroupLabel")}
                </label>
                <Input
                  type="number"
                  min={1}
                  max={8}
                  value={advancingPerGroup}
                  onChange={(e) => setAdvancingPerGroup(e.target.value)}
                  data-testid="standalone-advancing-per-group-input"
                />
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-4">
          <div className="space-y-1">
            <label className="font-medium text-muted-foreground text-xs">
              {t("setsGroupLabel")}
            </label>
            <select
              value={setRules.groupStage ?? setRules.defaultBestOf}
              onChange={(e) =>
                setSetRules((prev) => ({
                  ...prev,
                  groupStage: Number(e.target.value) as BestOfValue
                }))
              }
              className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
            >
              {bestOfValues.map((v) => (
                <option key={v} value={v}>
                  {t("bestOfOption", { n: v })}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="font-medium text-muted-foreground text-xs">
              {t("setsKnockoutLabel")}
            </label>
            <select
              value={setRules.knockout ?? setRules.defaultBestOf}
              onChange={(e) =>
                setSetRules((prev) => ({
                  ...prev,
                  knockout: Number(e.target.value) as BestOfValue
                }))
              }
              className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
            >
              {bestOfValues.map((v) => (
                <option key={v} value={v}>
                  {t("bestOfOption", { n: v })}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="font-medium text-muted-foreground text-xs">
              {t("setsFinalLabel")}
            </label>
            <select
              value={setRules.final ?? setRules.defaultBestOf}
              onChange={(e) =>
                setSetRules((prev) => ({
                  ...prev,
                  final: Number(e.target.value) as BestOfValue
                }))
              }
              className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
            >
              {bestOfValues.map((v) => (
                <option key={v} value={v}>
                  {t("bestOfOption", { n: v })}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="font-medium text-muted-foreground text-xs">
              {t("setsThirdPlaceLabel")}
            </label>
            <select
              value={setRules.thirdPlace ?? 3}
              onChange={(e) =>
                setSetRules((prev) => ({
                  ...prev,
                  thirdPlace: Number(e.target.value) as BestOfValue
                }))
              }
              className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
            >
              {bestOfValues.map((v) => (
                <option key={v} value={v}>
                  {t("bestOfOption", { n: v })}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {format !== "ROUND_ROBIN_ONLY" ? (
            <label className="flex items-center gap-2 text-foreground text-xs">
              <input
                type="checkbox"
                checked={hasThirdPlaceMatch}
                onChange={(e) => setHasThirdPlaceMatch(e.target.checked)}
                data-testid="standalone-third-place-checkbox"
              />
              {t("thirdPlaceToggle")}
            </label>
          ) : (
            <span />
          )}

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isSavingConfig}
            onClick={() => void handleSaveConfig()}
            data-testid="standalone-save-config-btn"
          >
            {isSavingConfig ? t("savingConfig") : t("saveConfigCta")}
          </Button>
        </div>
      </div>

      {/* Step 2: Ad-Hoc Guest Roster */}
      <div className="space-y-4 rounded-xl border border-border/60 bg-muted/20 p-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="flex items-center gap-2 font-medium text-foreground text-sm">
            <Users className="h-4 w-4 text-primary" />
            {t("stepParticipantsTitle")}
          </h4>
          <Badge variant="secondary">
            {tTournaments("participantsCount", { count: rows.length })}
          </Badge>
        </div>

        <div className="space-y-2.5">
          <div className="grid gap-2 sm:grid-cols-12">
            <Input
              value={addName}
              onChange={(e) => setAddName(e.target.value)}
              placeholder={tTournaments("participantNamePlaceholder")}
              className="sm:col-span-5"
              data-testid="standalone-add-name-input"
            />
            <Input
              value={addClub}
              onChange={(e) => setAddClub(e.target.value)}
              placeholder={tTournaments("participantClubPlaceholder")}
              className="sm:col-span-3"
              data-testid="standalone-add-club-input"
            />
            <div className="sm:col-span-4">
              <UsernameAutocompleteInput
                value={addUsername}
                onChange={setAddUsername}
                placeholder={tTournaments("linkUsernamePlaceholder")}
                testIdPrefix="standalone-add-username"
              />
            </div>
          </div>

          {isDoubles ? (
            <div className="grid gap-2 sm:grid-cols-12">
              <Input
                value={addPartnerName}
                onChange={(e) => setAddPartnerName(e.target.value)}
                placeholder={tTournaments("partnerNamePlaceholder")}
                className="sm:col-span-5"
                data-testid="standalone-add-partner-name-input"
              />
              <Input
                value={addPartnerClub}
                onChange={(e) => setAddPartnerClub(e.target.value)}
                placeholder={tTournaments("partnerClubPlaceholder")}
                className="sm:col-span-3"
                data-testid="standalone-add-partner-club-input"
              />
              <div className="sm:col-span-4">
                <UsernameAutocompleteInput
                  value={addPartnerUsername}
                  onChange={setAddPartnerUsername}
                  placeholder={tTournaments("linkUsernamePlaceholder")}
                  testIdPrefix="standalone-add-partner-username"
                />
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
            <Input
              type="number"
              min={1}
              value={addSeed}
              onChange={(e) => setAddSeed(e.target.value)}
              placeholder={tTournaments("seedPlaceholder")}
              className="w-full sm:w-36"
              data-testid="standalone-add-seed-input"
            />
            <Button
              type="button"
              size="sm"
              onClick={handleAddParticipant}
              disabled={!addName.trim() || (isDoubles && !addPartnerName.trim())}
              className="w-full shrink-0 gap-1.5 whitespace-nowrap sm:w-auto"
              data-testid="standalone-add-participant-btn"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>{tTournaments("addParticipantCta")}</span>
            </Button>
          </div>
        </div>

        {rows.length > 0 ? (
          <div className="space-y-1.5">
            {rows.map((r, idx) => (
              <div
                key={`${r.displayName}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/60 px-3 py-2 text-xs"
                data-testid={`standalone-participant-row-${idx}`}
              >
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {r.seedNumber ? `#${r.seedNumber}` : `#${idx + 1}`}
                  </Badge>
                  <span className="truncate font-medium text-foreground">
                    {r.partnerDisplayName
                      ? `${r.displayName} / ${r.partnerDisplayName}`
                      : r.displayName}
                  </span>
                  {r.username ? (
                    <Badge variant="secondary" className="font-mono text-[10px]">
                      @{r.username}
                    </Badge>
                  ) : null}
                  {isDoubles && r.partnerUsername ? (
                    <Badge variant="secondary" className="font-mono text-[10px]">
                      @{r.partnerUsername}
                    </Badge>
                  ) : null}
                  {r.clubName ? (
                    <span className="text-muted-foreground">({r.clubName})</span>
                  ) : null}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => handleRemoveRow(idx)}
                  data-testid={`standalone-remove-participant-btn-${idx}`}
                >
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isSavingParticipants}
            onClick={() => void handleSaveParticipants()}
            data-testid="standalone-save-participants-btn"
          >
            {tTournaments("saveParticipantsCta", { count: rows.length })}
          </Button>
        </div>
      </div>

      {errorMsg ? (
        <p className="text-destructive text-xs">{errorMsg}</p>
      ) : null}
      {successMsg ? (
        <p className="text-emerald-400 text-xs">{successMsg}</p>
      ) : null}

      <div className="flex justify-end">
        <Button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={isGenerating || rows.length < 2}
          className="gap-1.5"
          data-testid="standalone-generate-draw-btn"
        >
          <Play className="h-4 w-4" />
          {isGenerating ? t("generatingDraw") : t("generateDrawCta")}
        </Button>
      </div>
    </Card>
  );
}
