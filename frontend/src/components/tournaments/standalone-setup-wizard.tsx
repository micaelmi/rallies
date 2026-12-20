"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  HelpCircle,
  Pencil,
  Play,
  Plus,
  Settings2,
  Trash2,
  Users,
  X
} from "lucide-react";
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
import { cn } from "@/lib/utils";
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

const UNIFORM_BO5: StageSetRules = {
  defaultBestOf: 5,
  groupStage: 5,
  knockout: 5,
  final: 5,
  thirdPlace: 5
};

function hasDistinctStageSets(
  rules: StageSetRules | null | undefined,
  format: TournamentFormat | null | undefined
): boolean {
  if (!rules || !format || format === "ROUND_ROBIN_ONLY") return false;
  const base = rules.defaultBestOf ?? 5;
  const vals = [
    rules.groupStage ?? base,
    rules.knockout ?? base,
    rules.final ?? base,
    rules.thirdPlace ?? base
  ];
  return vals.some((v) => v !== base);
}

function normalizeRules(rules: StageSetRules | null | undefined): StageSetRules {
  if (!rules) return { ...UNIFORM_BO5 };
  const base = rules.defaultBestOf ?? 5;
  return {
    defaultBestOf: base,
    groupStage: rules.groupStage ?? base,
    knockout: rules.knockout ?? base,
    final: rules.final ?? base,
    thirdPlace: rules.thirdPlace ?? base
  };
}

function reindexSeeds(list: GuestParticipantDraft[]): GuestParticipantDraft[] {
  return list.map((item, idx) => ({
    ...item,
    seedNumber: String(idx + 1)
  }));
}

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

  const initialFormat = bracket.config.format ?? "GROUPS_AND_KNOCKOUT";
  const isUnconfigured = bracket.config.format === null;

  const [format, setFormat] = useState<TournamentFormat>(initialFormat);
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
  const [setRules, setSetRules] = useState<StageSetRules>(() =>
    isUnconfigured ? { ...UNIFORM_BO5 } : normalizeRules(bracket.config.stageSetRules)
  );
  const [useCustomStageSets, setUseCustomStageSets] = useState<boolean>(() =>
    isUnconfigured
      ? false
      : hasDistinctStageSets(bracket.config.stageSetRules, bracket.config.format)
  );
  const [showSeedingInfo, setShowSeedingInfo] = useState(false);

  const [rows, setRows] = useState<GuestParticipantDraft[]>(() =>
    bracket.participants.map((p, idx) => ({
      displayName: p.displayName,
      clubName: p.clubName ?? "",
      username: p.linkedUsername ?? "",
      partnerDisplayName: p.partnerDisplayName ?? "",
      partnerClubName: p.partnerClubName ?? "",
      partnerUsername: p.partnerLinkedUsername ?? "",
      seedNumber:
        p.seedNumber !== null ? String(p.seedNumber) : String(idx + 1)
    }))
  );

  const [addName, setAddName] = useState("");
  const [addClub, setAddClub] = useState("");
  const [addUsername, setAddUsername] = useState("");
  const [addPartnerName, setAddPartnerName] = useState("");
  const [addPartnerClub, setAddPartnerClub] = useState("");
  const [addPartnerUsername, setAddPartnerUsername] = useState("");
  const [addSeed, setAddSeed] = useState(() =>
    String(bracket.participants.length + 1)
  );

  // Drag & drop state
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  // Inline edit state for draft rows
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<GuestParticipantDraft | null>(null);

  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isSavingParticipants, setIsSavingParticipants] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isRoundRobin = format === "ROUND_ROBIN_ONLY";

  useEffect(() => {
    const nextFmt = bracket.config.format ?? "GROUPS_AND_KNOCKOUT";
    const uncfg = bracket.config.format === null;
    setFormat(nextFmt);
    setSeedingMode(bracket.config.seedingMode ?? "SEEDED_SNAKE");
    setPlayersPerGroup(String(bracket.config.playersPerGroup ?? 3));
    setAdvancingPerGroup(String(bracket.config.advancingPerGroup ?? 2));
    setHasThirdPlaceMatch(bracket.config.hasThirdPlaceMatch);
    setSetRules(
      uncfg ? { ...UNIFORM_BO5 } : normalizeRules(bracket.config.stageSetRules)
    );
    setUseCustomStageSets(
      uncfg
        ? false
        : hasDistinctStageSets(bracket.config.stageSetRules, bracket.config.format)
    );
    const nextRows = bracket.participants.map((p, idx) => ({
      displayName: p.displayName,
      clubName: p.clubName ?? "",
      username: p.linkedUsername ?? "",
      partnerDisplayName: p.partnerDisplayName ?? "",
      partnerClubName: p.partnerClubName ?? "",
      partnerUsername: p.partnerLinkedUsername ?? "",
      seedNumber:
        p.seedNumber !== null ? String(p.seedNumber) : String(idx + 1)
    }));
    setRows(nextRows);
    setAddSeed(String(nextRows.length + 1));
  }, [bracket]);

  useEffect(() => {
    if (!showSeedingInfo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowSeedingInfo(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showSeedingInfo]);

  const applyUniformBestOf = (val: BestOfValue) => {
    setSetRules({
      defaultBestOf: val,
      groupStage: val,
      knockout: val,
      final: val,
      thirdPlace: val
    });
  };

  const buildConfigPayload = () => {
    if (isRoundRobin) {
      const uniform = setRules.defaultBestOf ?? 5;
      return {
        format: "ROUND_ROBIN_ONLY" as const,
        seedingMode: "RANDOM" as const,
        hasThirdPlaceMatch: false,
        playersPerGroup: null,
        advancingPerGroup: null,
        stageSetRules: {
          defaultBestOf: uniform,
          groupStage: uniform,
          knockout: uniform,
          final: uniform,
          thirdPlace: uniform
        }
      };
    }

    const effectiveRules: StageSetRules = useCustomStageSets
      ? normalizeRules(setRules)
      : {
          defaultBestOf: setRules.defaultBestOf ?? 5,
          groupStage: setRules.defaultBestOf ?? 5,
          knockout: setRules.defaultBestOf ?? 5,
          final: setRules.defaultBestOf ?? 5,
          thirdPlace: setRules.defaultBestOf ?? 5
        };

    return {
      format,
      seedingMode,
      hasThirdPlaceMatch,
      playersPerGroup:
        format === "SINGLE_ELIMINATION"
          ? null
          : Math.max(2, Number(playersPerGroup) || 3),
      advancingPerGroup:
        format === "GROUPS_AND_KNOCKOUT"
          ? Math.max(1, Number(advancingPerGroup) || 2)
          : null,
      stageSetRules: effectiveRules
    };
  };

  const buildParticipantsPayload = (targetRows: GuestParticipantDraft[]) => ({
    participants: targetRows.map((r, idx) => {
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
        seedNumber: isRoundRobin ? null : Number(r.seedNumber) || idx + 1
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
    const nextSeedVal = addSeed.trim() || String(rows.length + 1);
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
        seedNumber: nextSeedVal
      }
    ];
    setRows(nextRows);
    setAddName("");
    setAddClub("");
    setAddUsername("");
    setAddPartnerName("");
    setAddPartnerClub("");
    setAddPartnerUsername("");
    setAddSeed(String(nextRows.length + 1));
  };

  const handleRemoveRow = (idx: number) => {
    const filtered = rows.filter((_, i) => i !== idx);
    const nextRows = isRoundRobin ? filtered : reindexSeeds(filtered);
    setRows(nextRows);
    setAddSeed(String(nextRows.length + 1));
    if (editingIdx === idx) {
      setEditingIdx(null);
      setEditDraft(null);
    }
  };

  const moveRow = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= rows.length) return;
    const next = rows.slice();
    const [moved] = next.splice(fromIdx, 1);
    if (!moved) return;
    next.splice(toIdx, 0, moved);
    setRows(reindexSeeds(next));
    setEditingIdx(null);
    setEditDraft(null);
  };

  const startEditRow = (idx: number) => {
    const target = rows[idx];
    if (!target) return;
    setEditingIdx(idx);
    setEditDraft({ ...target });
  };

  const commitEditRow = () => {
    if (editingIdx === null || !editDraft || !editDraft.displayName.trim()) {
      return;
    }
    if (isDoubles && !editDraft.partnerDisplayName.trim()) return;
    setRows((prev) =>
      prev.map((item, i) =>
        i === editingIdx
          ? {
              ...editDraft,
              displayName: editDraft.displayName.trim(),
              clubName: editDraft.clubName.trim(),
              username: editDraft.username.trim().replace(/^@+/, ""),
              partnerDisplayName: editDraft.partnerDisplayName.trim(),
              partnerClubName: editDraft.partnerClubName.trim(),
              partnerUsername: editDraft.partnerUsername
                .trim()
                .replace(/^@+/, "")
            }
          : item
      )
    );
    setEditingIdx(null);
    setEditDraft(null);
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
      className="space-y-6 border-border bg-card p-6"
      data-testid="standalone-setup-wizard"
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-semibold text-foreground text-base">
            <Settings2 className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
            {tTournaments("wizardTitle")}
          </h3>
          <Badge variant="outline">{bracket.category.code}</Badge>
        </div>
        <p className="text-muted-foreground text-sm">
          {tTournaments("wizardSubtitle")}
        </p>
      </div>

      {/* Step 1: Format & Best-Of Rules */}
      <div className="space-y-4 rounded-xl border border-border bg-muted p-4">
        <h4 className="font-medium text-foreground text-sm">
          {t("stepFormatTitle")}
        </h4>

        <div className={cn("grid gap-4", !isRoundRobin && "sm:grid-cols-2")}>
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

          {!isRoundRobin ? (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <label className="font-medium text-muted-foreground text-xs">
                  {t("seedingLabel")}
                </label>
                <button
                  type="button"
                  onClick={() => setShowSeedingInfo(true)}
                  aria-label={t("seedingInfoAria")}
                  data-testid="seeding-info-btn"
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full text-muted-foreground hover:text-primary transition-colors"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                </button>
              </div>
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
          ) : null}
        </div>

        {format === "GROUPS_AND_KNOCKOUT" ? (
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
          </div>
        ) : null}

        {/* Game length / Best-of sets */}
        <div className="space-y-3">
          {!useCustomStageSets || isRoundRobin ? (
            <div className="flex flex-wrap items-end gap-4">
              <div className="w-full space-y-1 sm:w-52">
                <label className="font-medium text-muted-foreground text-xs">
                  {t("gameLengthLabel")}
                </label>
                <select
                  value={setRules.defaultBestOf ?? 5}
                  onChange={(e) =>
                    applyUniformBestOf(Number(e.target.value) as BestOfValue)
                  }
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
                  data-testid="standalone-game-length-select"
                >
                  {bestOfValues.map((v) => (
                    <option key={v} value={v}>
                      {t("bestOfOption", { n: v })}
                    </option>
                  ))}
                </select>
              </div>

              {!isRoundRobin ? (
                <label className="flex h-9 items-center gap-2 text-foreground text-xs">
                  <input
                    type="checkbox"
                    checked={useCustomStageSets}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setUseCustomStageSets(checked);
                      if (checked) {
                        const base = setRules.defaultBestOf ?? 5;
                        setSetRules({
                          defaultBestOf: base,
                          groupStage: base,
                          knockout: base,
                          final: base,
                          thirdPlace: base
                        });
                      }
                    }}
                    data-testid="standalone-custom-stage-sets-checkbox"
                  />
                  <span>{t("customStageSetsToggle")}</span>
                </label>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-foreground text-xs">
                <input
                  type="checkbox"
                  checked={useCustomStageSets}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setUseCustomStageSets(checked);
                    if (!checked) {
                      applyUniformBestOf(setRules.defaultBestOf ?? 5);
                    }
                  }}
                  data-testid="standalone-custom-stage-sets-checkbox"
                />
                <span>{t("customStageSetsToggle")}</span>
              </label>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {format === "GROUPS_AND_KNOCKOUT" ? (
                  <div className="space-y-1">
                    <label className="font-medium text-muted-foreground text-xs">
                      {t("setsGroupLabel")}
                    </label>
                    <select
                      value={setRules.groupStage ?? 5}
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
                ) : null}

                <div className="space-y-1">
                  <label className="font-medium text-muted-foreground text-xs">
                    {t("setsKnockoutLabel")}
                  </label>
                  <select
                    value={setRules.knockout ?? 5}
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
                    value={setRules.final ?? 5}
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

                {hasThirdPlaceMatch ? (
                  <div className="space-y-1">
                    <label className="font-medium text-muted-foreground text-xs">
                      {t("setsThirdPlaceLabel")}
                    </label>
                    <select
                      value={setRules.thirdPlace ?? 5}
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
                ) : null}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {!isRoundRobin ? (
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
      <div className="space-y-4 rounded-xl border border-border bg-muted p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="flex items-center gap-2 font-medium text-foreground text-sm">
              <Users className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
              {t("stepParticipantsTitle")}
            </h4>
            {!isRoundRobin && rows.length > 1 ? (
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {t("dragToReorderHint")}
              </p>
            ) : null}
          </div>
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
            {!isRoundRobin ? (
              <Input
                type="number"
                min={1}
                value={addSeed}
                onChange={(e) => setAddSeed(e.target.value)}
                placeholder={tTournaments("seedPlaceholder")}
                className="w-full sm:w-36"
                data-testid="standalone-add-seed-input"
              />
            ) : null}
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
          <div className="space-y-1.5" data-testid="standalone-participants-list">
            {rows.map((r, idx) => {
              const isEditing = editingIdx === idx && editDraft !== null;
              return (
                <div
                  key={`${r.displayName}-${idx}`}
                  draggable={!isRoundRobin && !isEditing}
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => {
                    if (isRoundRobin || dragIdx === null) return;
                    e.preventDefault();
                    setDragOverIdx(idx);
                  }}
                  onDragLeave={() => {
                    if (dragOverIdx === idx) setDragOverIdx(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIdx !== null && dragIdx !== idx) {
                      moveRow(dragIdx, idx);
                    }
                    setDragIdx(null);
                    setDragOverIdx(null);
                  }}
                  onDragEnd={() => {
                    setDragIdx(null);
                    setDragOverIdx(null);
                  }}
                  className={cn(
                    "rounded-lg border border-border bg-background px-3 py-2 text-xs transition-colors",
                    !isRoundRobin && !isEditing && "cursor-grab active:cursor-grabbing",
                    dragOverIdx === idx && "border-primary bg-primary/10"
                  )}
                  data-testid={`standalone-participant-row-${idx}`}
                >
                  {isEditing && editDraft ? (
                    <div className="space-y-2">
                      <div className="grid gap-2 sm:grid-cols-12">
                        <Input
                          value={editDraft.displayName}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              displayName: e.target.value
                            })
                          }
                          placeholder={tTournaments("participantNamePlaceholder")}
                          className="h-8 text-xs sm:col-span-5"
                        />
                        <Input
                          value={editDraft.clubName}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              clubName: e.target.value
                            })
                          }
                          placeholder={tTournaments("participantClubPlaceholder")}
                          className="h-8 text-xs sm:col-span-3"
                        />
                        <div className="sm:col-span-4">
                          <UsernameAutocompleteInput
                            value={editDraft.username}
                            onChange={(val) =>
                              setEditDraft({ ...editDraft, username: val })
                            }
                            placeholder={tTournaments("linkUsernamePlaceholder")}
                            testIdPrefix={`standalone-edit-username-${idx}`}
                          />
                        </div>
                      </div>
                      {isDoubles ? (
                        <div className="grid gap-2 sm:grid-cols-12">
                          <Input
                            value={editDraft.partnerDisplayName}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                partnerDisplayName: e.target.value
                              })
                            }
                            placeholder={tTournaments("partnerNamePlaceholder")}
                            className="h-8 text-xs sm:col-span-5"
                          />
                          <Input
                            value={editDraft.partnerClubName}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                partnerClubName: e.target.value
                              })
                            }
                            placeholder={tTournaments("partnerClubPlaceholder")}
                            className="h-8 text-xs sm:col-span-3"
                          />
                          <div className="sm:col-span-4">
                            <UsernameAutocompleteInput
                              value={editDraft.partnerUsername}
                              onChange={(val) =>
                                setEditDraft({
                                  ...editDraft,
                                  partnerUsername: val
                                })
                              }
                              placeholder={tTournaments("linkUsernamePlaceholder")}
                              testIdPrefix={`standalone-edit-partner-username-${idx}`}
                            />
                          </div>
                        </div>
                      ) : null}
                      <div className="flex justify-end gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2"
                          onClick={() => {
                            setEditingIdx(null);
                            setEditDraft(null);
                          }}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 px-2"
                          onClick={commitEditRow}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        {!isRoundRobin ? (
                          <GripVertical className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        ) : null}
                        {!isRoundRobin ? (
                          <Badge
                            variant="outline"
                            className="font-mono text-[10px]"
                          >
                            #{r.seedNumber || idx + 1}
                          </Badge>
                        ) : null}
                        <span className="truncate font-medium text-foreground">
                          {r.partnerDisplayName
                            ? `${r.displayName} / ${r.partnerDisplayName}`
                            : r.displayName}
                        </span>
                        {r.username ? (
                          <Badge
                            variant="secondary"
                            className="font-mono text-[10px]"
                          >
                            @{r.username}
                          </Badge>
                        ) : null}
                        {isDoubles && r.partnerUsername ? (
                          <Badge
                            variant="secondary"
                            className="font-mono text-[10px]"
                          >
                            @{r.partnerUsername}
                          </Badge>
                        ) : null}
                        {r.clubName ? (
                          <span className="text-muted-foreground">
                            ({r.clubName})
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-1">
                        {!isRoundRobin ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 w-7 p-0"
                              disabled={idx === 0}
                              onClick={() => moveRow(idx, idx - 1)}
                              aria-label={t("moveUpAria")}
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 w-7 p-0"
                              disabled={idx === rows.length - 1}
                              onClick={() => moveRow(idx, idx + 1)}
                              aria-label={t("moveDownAria")}
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0"
                          onClick={() => startEditRow(idx)}
                          aria-label={tTournaments("editParticipantCta")}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0"
                          onClick={() => handleRemoveRow(idx)}
                          data-testid={`standalone-remove-participant-btn-${idx}`}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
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

      {/* Seeding Mode Info Modal */}
      {showSeedingInfo ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setShowSeedingInfo(false)}
          data-testid="seeding-info-modal"
        >
          <Card
            className="w-full max-w-md space-y-4 p-5 sm:p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <h4 className="font-semibold text-foreground text-base">
                {t("seedingInfoTitle")}
              </h4>
              <button
                type="button"
                onClick={() => setShowSeedingInfo(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={t("cancel")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-muted-foreground">
              <div className="rounded-lg border border-border bg-muted p-3 space-y-1">
                <p className="font-semibold text-foreground">
                  {t("seedingSnake")}
                </p>
                <p className="leading-relaxed">{t("seedingSnakeDesc")}</p>
              </div>
              <div className="rounded-lg border border-border bg-muted p-3 space-y-1">
                <p className="font-semibold text-foreground">
                  {t("seedingRandom")}
                </p>
                <p className="leading-relaxed">{t("seedingRandomDesc")}</p>
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                onClick={() => setShowSeedingInfo(false)}
              >
                {t("close")}
              </Button>
            </div>
          </Card>
        </div>
      ) : null}
    </Card>
  );
}
