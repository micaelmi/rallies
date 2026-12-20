"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  GripVertical,
  HelpCircle,
  Play,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
import type {
  BestOfValue,
  LeaguePlayerWithHintsView,
  StageSetRules,
  StandingsResponseView,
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

function computeAgeFromBirthDate(
  birthDate: string | null | undefined
): number | null {
  if (!birthDate) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!year || !month || !day) return null;
  const today = new Date();
  let age = today.getFullYear() - year;
  const mDiff = today.getMonth() + 1 - month;
  if (mDiff < 0 || (mDiff === 0 && today.getDate() < day)) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

function reindexSeeds(list: ParticipantDraftRow[]): ParticipantDraftRow[] {
  return list.map((item, idx) => ({
    ...item,
    seedNumber: String(idx + 1)
  }));
}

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

  const isUnconfigured = bracket.config.format === null;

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
  const [setRules, setSetRules] = useState<StageSetRules>(() =>
    isUnconfigured ? { ...UNIFORM_BO5 } : normalizeRules(bracket.config.stageSetRules)
  );
  const [useCustomStageSets, setUseCustomStageSets] = useState<boolean>(() =>
    isUnconfigured
      ? false
      : hasDistinctStageSets(bracket.config.stageSetRules, bracket.config.format)
  );
  const [showSeedingInfo, setShowSeedingInfo] = useState(false);

  const [rows, setRows] = useState<ParticipantDraftRow[]>(() =>
    bracket.participants.map((p, idx) => ({
      leaguePlayerId: p.leaguePlayerId,
      partnerPlayerId: p.partnerPlayerId ?? "",
      seedNumber:
        p.seedNumber !== null ? String(p.seedNumber) : String(idx + 1)
    }))
  );

  // Category ranking points fetched for auto-seeding
  const [rankingPointsMap, setRankingPointsMap] = useState<Map<string, number>>(
    () => new Map()
  );

  // Multi-select picker state (SINGLES) + searchable pair picker (DOUBLES)
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerGenderFilter, setPickerGenderFilter] = useState<"ALL" | "M" | "F">("ALL");
  const [pickerMinAge, setPickerMinAge] = useState("");
  const [pickerMaxAge, setPickerMaxAge] = useState("");
  const [selectedPickerIds, setSelectedPickerIds] = useState<Set<string>>(
    () => new Set()
  );
  const [addPlayerId, setAddPlayerId] = useState("");
  const [addPartnerId, setAddPartnerId] = useState("");
  const [addSeed, setAddSeed] = useState(() =>
    String(bracket.participants.length + 1)
  );

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  // Inline quick-create player
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [quickClub, setQuickClub] = useState("");
  const [quickRating, setQuickRating] = useState("");
  const [quickUsername, setQuickUsername] = useState("");
  const [isCreatingPlayer, setIsCreatingPlayer] = useState(false);

  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isSavingParticipants, setIsSavingParticipants] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isRoundRobin = format === "ROUND_ROBIN_ONLY";

  const playerById = useMemo(() => {
    const map = new Map<string, LeaguePlayerWithHintsView>();
    for (const p of leaguePlayers) {
      map.set(p.id, p);
    }
    return map;
  }, [leaguePlayers]);

  useEffect(() => {
    let active = true;
    const loadStandings = async () => {
      try {
        const token = await getToken();
        const params = new URLSearchParams();
        if (bracket.category.seasonId) {
          params.set("seasonId", bracket.category.seasonId);
        }
        params.set("categoryId", bracket.category.id);
        const res = await fetch(
          `${getApiBaseUrl()}/leagues/${encodeURIComponent(bracket.leagueSlug)}/standings?${params.toString()}`,
          {
            headers: {
              "x-locale": locale,
              ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            cache: "no-store"
          }
        );
        if (!res.ok || !active) return;
        const data = (await res.json()) as StandingsResponseView;
        const nextMap = new Map<string, number>();
        for (const r of data.rows ?? []) {
          nextMap.set(r.playerId, r.totalPoints ?? 0);
          if (r.partnerPlayerId) {
            nextMap.set(
              r.partnerPlayerId,
              Math.max(nextMap.get(r.partnerPlayerId) ?? 0, r.totalPoints ?? 0)
            );
          }
        }
        if (active) setRankingPointsMap(nextMap);
      } catch {
        // non-blocking
      }
    };
    void loadStandings();
    return () => {
      active = false;
    };
  }, [bracket.category.id, bracket.category.seasonId, bracket.leagueSlug, getToken, locale]);

  useEffect(() => {
    const uncfg = bracket.config.format === null;
    setFormat(bracket.config.format ?? "GROUPS_AND_KNOCKOUT");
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
      leaguePlayerId: p.leaguePlayerId,
      partnerPlayerId: p.partnerPlayerId ?? "",
      seedNumber:
        p.seedNumber !== null ? String(p.seedNumber) : String(idx + 1)
    }));
    setRows(nextRows);
    setAddSeed(String(nextRows.length + 1));
    setSelectedPickerIds(new Set());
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

  const usedPlayerIds = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      set.add(r.leaguePlayerId);
      if (r.partnerPlayerId) set.add(r.partnerPlayerId);
    }
    return set;
  }, [rows]);

  const getRowRankingScore = useCallback(
    (row: ParticipantDraftRow): number => {
      const p1 = rankingPointsMap.get(row.leaguePlayerId) ?? 0;
      const p2 = row.partnerPlayerId
        ? (rankingPointsMap.get(row.partnerPlayerId) ?? 0)
        : 0;
      return isDoubles ? p1 + p2 : p1;
    },
    [isDoubles, rankingPointsMap]
  );

  const getRowRatingScore = useCallback(
    (row: ParticipantDraftRow): number | null => {
      const r1 = playerById.get(row.leaguePlayerId)?.rating ?? null;
      const r2 = row.partnerPlayerId
        ? (playerById.get(row.partnerPlayerId)?.rating ?? null)
        : null;
      if (r1 === null && r2 === null) return null;
      return (r1 ?? 0) + (r2 ?? 0);
    },
    [playerById]
  );

  const sortRowsBySeedCriteria = useCallback(
    (list: ParticipantDraftRow[], mode: TournamentSeedingMode): ParticipantDraftRow[] => {
      const indexed = list.map((row, idx) => ({
        row,
        idx,
        pts: getRowRankingScore(row),
        rating: getRowRatingScore(row),
        rand: Math.random()
      }));
      indexed.sort((a, b) => {
        if (b.pts !== a.pts) return b.pts - a.pts;
        const ra = a.rating ?? -1;
        const rb = b.rating ?? -1;
        if (rb !== ra) return rb - ra;
        return mode === "RANDOM" ? a.rand - b.rand : a.idx - b.idx;
      });
      return reindexSeeds(indexed.map((item) => item.row));
    },
    [getRowRatingScore, getRowRankingScore]
  );

  const handleAutoSeed = () => {
    setRows((prev) => sortRowsBySeedCriteria(prev, seedingMode));
    setSuccessMsg(t("autoSeedApplied"));
  };

  const hasPickerFilters =
    Boolean(pickerSearch.trim()) ||
    pickerGenderFilter !== "ALL" ||
    Boolean(pickerMinAge.trim()) ||
    Boolean(pickerMaxAge.trim());

  const filteredAvailablePlayers = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    const minAgeNum = pickerMinAge.trim() ? Number(pickerMinAge) : null;
    const maxAgeNum = pickerMaxAge.trim() ? Number(pickerMaxAge) : null;
    const hasMin = minAgeNum !== null && Number.isFinite(minAgeNum);
    const hasMax = maxAgeNum !== null && Number.isFinite(maxAgeNum);

    return leaguePlayers
      .filter((p) => !usedPlayerIds.has(p.id))
      .filter((p) => {
        if (pickerGenderFilter !== "ALL" && p.gender !== pickerGenderFilter) {
          return false;
        }
        if (hasMin || hasMax) {
          const age = computeAgeFromBirthDate(p.birthDate);
          if (age === null) return false;
          if (hasMin && age < minAgeNum!) return false;
          if (hasMax && age > maxAgeNum!) return false;
        }
        if (!q) return true;
        return (
          p.displayName.toLowerCase().includes(q) ||
          (p.clubName ?? "").toLowerCase().includes(q) ||
          (p.linkedUsername ?? "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const ptsDiff =
          (rankingPointsMap.get(b.id) ?? 0) - (rankingPointsMap.get(a.id) ?? 0);
        if (ptsDiff !== 0) return ptsDiff;
        const ratingDiff = (b.rating ?? -1) - (a.rating ?? -1);
        if (ratingDiff !== 0) return ratingDiff;
        return a.displayName.localeCompare(b.displayName);
      });
  }, [
    leaguePlayers,
    pickerGenderFilter,
    pickerMaxAge,
    pickerMinAge,
    pickerSearch,
    rankingPointsMap,
    usedPlayerIds
  ]);

  const togglePickerId = (playerId: string) => {
    setSelectedPickerIds((prev) => {
      const next = new Set(prev);
      if (next.has(playerId)) {
        next.delete(playerId);
      } else {
        next.add(playerId);
      }
      return next;
    });
  };

  const handleSelectAllVisible = () => {
    setSelectedPickerIds((prev) => {
      const next = new Set(prev);
      for (const p of filteredAvailablePlayers) {
        next.add(p.id);
      }
      return next;
    });
  };

  const handleAddSelectedBatch = () => {
    if (selectedPickerIds.size === 0) return;
    const added: ParticipantDraftRow[] = Array.from(selectedPickerIds)
      .filter((id) => !usedPlayerIds.has(id))
      .map((id) => ({
        leaguePlayerId: id,
        partnerPlayerId: "",
        seedNumber: ""
      }));
    if (added.length === 0) return;

    const combined = [...rows, ...added];
    const nextRows = isRoundRobin
      ? combined
      : sortRowsBySeedCriteria(combined, seedingMode);
    setRows(nextRows);
    setSelectedPickerIds(new Set());
    setAddSeed(String(nextRows.length + 1));
  };

  const handleAddParticipantPair = () => {
    if (!addPlayerId || !addPartnerId || addPartnerId === addPlayerId) return;
    const nextRows = [
      ...rows,
      {
        leaguePlayerId: addPlayerId,
        partnerPlayerId: addPartnerId,
        seedNumber: addSeed.trim() || String(rows.length + 1)
      }
    ];
    setRows(
      isRoundRobin
        ? nextRows
        : sortRowsBySeedCriteria(nextRows, seedingMode)
    );
    setAddPlayerId("");
    setAddPartnerId("");
    setAddSeed(String(nextRows.length + 1));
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

  const buildParticipantsPayload = (targetRows: ParticipantDraftRow[] = rows) => ({
    participants: targetRows.map((r, idx) => ({
      leaguePlayerId: r.leaguePlayerId,
      ...(isDoubles && r.partnerPlayerId
        ? { partnerPlayerId: r.partnerPlayerId }
        : {}),
      seedNumber: isRoundRobin ? null : Number(r.seedNumber) || idx + 1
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
        body: JSON.stringify(buildParticipantsPayload(targetRows))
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

  const moveRow = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= rows.length) return;
    const next = rows.slice();
    const [moved] = next.splice(fromIdx, 1);
    if (!moved) return;
    next.splice(toIdx, 0, moved);
    setRows(reindexSeeds(next));
  };

  const handleQuickCreatePlayer = async () => {
    if (!quickName.trim()) return;
    setIsCreatingPlayer(true);
    setErrorMsg(null);
    try {
      const token = await getToken();
      const cleanUser = quickUsername.trim().replace(/^@+/, "");
      const parsedRating = quickRating.trim()
        ? Math.max(0, Math.min(9999, Math.trunc(Number(quickRating))))
        : null;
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
            ...(parsedRating !== null && Number.isFinite(parsedRating)
              ? { rating: parsedRating }
              : {}),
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
        setRows((prev) => {
          const next = [
            ...prev,
            {
              leaguePlayerId: created.id,
              partnerPlayerId: "",
              seedNumber: String(prev.length + 1)
            }
          ];
          setAddSeed(String(next.length + 1));
          return next;
        });
      } else {
        setAddPlayerId(created.id);
      }
      setQuickName("");
      setQuickClub("");
      setQuickRating("");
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
        body: JSON.stringify(buildParticipantsPayload(rows))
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
          <Settings2 className="h-5 w-5 text-brand-lime [.light_&]:text-brand-lime-ink" />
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
      <div className="space-y-4 rounded-xl border border-border bg-muted p-4">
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

        <div
          className={cn(
            "grid gap-3 sm:items-end",
            !isRoundRobin && "sm:grid-cols-2 lg:grid-cols-4"
          )}
        >
          <div className="space-y-1.5">
            <label
              htmlFor="wizard-format-select"
              className="flex h-4 items-center text-xs font-medium leading-none text-muted-foreground"
            >
              {t("formatLabel")}
            </label>
            <select
              id="wizard-format-select"
              value={format}
              onChange={(e) => setFormat(e.target.value as TournamentFormat)}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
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
          </div>

          {!isRoundRobin ? (
            <div className="space-y-1.5">
              <div className="flex h-4 items-center gap-1.5">
                <label
                  htmlFor="wizard-seeding-select"
                  className="text-xs font-medium leading-none text-muted-foreground"
                >
                  {t("seedingLabel")}
                </label>
                <button
                  type="button"
                  onClick={() => setShowSeedingInfo(true)}
                  aria-label={t("seedingInfoAria")}
                  data-testid="wizard-seeding-info-btn"
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full text-muted-foreground hover:text-primary transition-colors"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                </button>
              </div>
              <select
                id="wizard-seeding-select"
                value={seedingMode}
                onChange={(e) =>
                  setSeedingMode(e.target.value as TournamentSeedingMode)
                }
                className="flex h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                data-testid="wizard-seeding-select"
              >
                <option value="SEEDED_SNAKE">{t("seedingSnake")}</option>
                <option value="RANDOM">{t("seedingRandom")}</option>
              </select>
            </div>
          ) : null}

          {format === "GROUPS_AND_KNOCKOUT" ? (
            <>
              <div className="space-y-1.5">
                <label
                  htmlFor="wizard-ppg-input"
                  className="flex h-4 items-center text-xs font-medium leading-none text-muted-foreground"
                >
                  {t("playersPerGroupLabel")}
                </label>
                <Input
                  id="wizard-ppg-input"
                  type="number"
                  min={2}
                  max={16}
                  value={playersPerGroup}
                  onChange={(e) => setPlayersPerGroup(e.target.value)}
                  className="h-10"
                  data-testid="wizard-ppg-input"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="wizard-apg-input"
                  className="flex h-4 items-center text-xs font-medium leading-none text-muted-foreground"
                >
                  {t("advancingPerGroupLabel")}
                </label>
                <Input
                  id="wizard-apg-input"
                  type="number"
                  min={1}
                  max={8}
                  value={advancingPerGroup}
                  onChange={(e) => setAdvancingPerGroup(e.target.value)}
                  className="h-10"
                  data-testid="wizard-apg-input"
                />
              </div>
            </>
          ) : null}
        </div>

        {/* Game length / Best-of sets */}
        <div className="space-y-3">
          {!useCustomStageSets || isRoundRobin ? (
            <div className="flex flex-wrap items-end gap-4">
              <div className="w-full space-y-1.5 sm:w-52">
                <label
                  htmlFor="wizard-game-length-select"
                  className="flex h-4 items-center text-xs font-medium leading-none text-muted-foreground"
                >
                  {t("gameLengthLabel")}
                </label>
                <select
                  id="wizard-game-length-select"
                  value={setRules.defaultBestOf ?? 5}
                  onChange={(e) =>
                    applyUniformBestOf(Number(e.target.value) as BestOfValue)
                  }
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                  data-testid="wizard-game-length-select"
                >
                  {bestOfChoices.map((n) => (
                    <option key={n} value={n}>
                      {t("bestOfOption", { n })}
                    </option>
                  ))}
                </select>
              </div>

              {!isRoundRobin ? (
                <label className="inline-flex h-10 items-center gap-2 text-xs font-medium">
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
                    data-testid="wizard-custom-stage-sets-checkbox"
                  />
                  <span>{t("customStageSetsToggle")}</span>
                </label>
              ) : null}
            </div>
          ) : (
            <div className="space-y-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium">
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
                  data-testid="wizard-custom-stage-sets-checkbox"
                />
                <span>{t("customStageSetsToggle")}</span>
              </label>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {format === "GROUPS_AND_KNOCKOUT" ? (
                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground">
                      {t("setsGroupLabel")}
                    </span>
                    <select
                      value={setRules.groupStage ?? 5}
                      onChange={(e) =>
                        setSetRules((prev) => ({
                          ...prev,
                          groupStage: Number(e.target.value) as BestOfValue
                        }))
                      }
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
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

                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    {t("setsKnockoutLabel")}
                  </span>
                  <select
                    value={setRules.knockout ?? 5}
                    onChange={(e) =>
                      setSetRules((prev) => ({
                        ...prev,
                        knockout: Number(e.target.value) as BestOfValue
                      }))
                    }
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                    data-testid="wizard-sets-knockout-select"
                  >
                    {bestOfChoices.map((n) => (
                      <option key={n} value={n}>
                        {t("bestOfOption", { n })}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    {t("setsFinalLabel")}
                  </span>
                  <select
                    value={setRules.final ?? 5}
                    onChange={(e) =>
                      setSetRules((prev) => ({
                        ...prev,
                        final: Number(e.target.value) as BestOfValue
                      }))
                    }
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                    data-testid="wizard-sets-final-select"
                  >
                    {bestOfChoices.map((n) => (
                      <option key={n} value={n}>
                        {t("bestOfOption", { n })}
                      </option>
                    ))}
                  </select>
                </label>

                {hasThirdPlaceMatch ? (
                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground">
                      {t("setsThirdPlaceLabel")}
                    </span>
                    <select
                      value={setRules.thirdPlace ?? 5}
                      onChange={(e) =>
                        setSetRules((prev) => ({
                          ...prev,
                          thirdPlace: Number(e.target.value) as BestOfValue
                        }))
                      }
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                      data-testid="wizard-sets-third-select"
                    >
                      {bestOfChoices.map((n) => (
                        <option key={n} value={n}>
                          {t("bestOfOption", { n })}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
              </div>
            </div>
          )}

          {!isRoundRobin ? (
            <label className="inline-flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={hasThirdPlaceMatch}
                onChange={(e) => setHasThirdPlaceMatch(e.target.checked)}
                data-testid="wizard-third-place-checkbox"
              />
              <span>{t("thirdPlaceToggle")}</span>
            </label>
          ) : null}
        </div>
      </div>

      {/* Step 2: Participants & Seeds */}
      <div className="space-y-4 rounded-xl border border-border bg-muted p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="flex items-center gap-2 font-semibold text-sm text-foreground">
              <Users className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
              <span>{t("stepParticipantsTitle")}</span>
              <Badge variant="secondary">{rows.length}</Badge>
            </h4>
            {!isRoundRobin && rows.length > 1 ? (
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {t("autoSeedCriteriaHint")}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!isRoundRobin && rows.length > 1 ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleAutoSeed}
                data-testid="wizard-auto-seed-btn"
                className="gap-1.5"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                <span>{t("autoSeedCta")}</span>
              </Button>
            ) : null}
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
          <div className="grid gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_0.7fr_1fr_auto] sm:items-end">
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
            <Input
              type="number"
              min={0}
              max={9999}
              value={quickRating}
              onChange={(e) => setQuickRating(e.target.value)}
              placeholder={tLeagues("playerRatingPlaceholder")}
              data-testid="wizard-quick-player-rating"
            />
            <UsernameAutocompleteInput
              value={quickUsername}
              onChange={setQuickUsername}
              testIdPrefix="wizard-quick-player-username"
            />
            <Button
              type="button"
              size="sm"
              className="h-10"
              disabled={isCreatingPlayer || !quickName.trim()}
              onClick={() => void handleQuickCreatePlayer()}
              data-testid="wizard-quick-player-save-btn"
            >
              {t("addParticipantCta")}
            </Button>
          </div>
        ) : null}

        {/* Searchable Multi-Select Player Picker */}
        <div className="space-y-2.5 rounded-lg border border-border bg-background/70 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder={t("pickerSearchPlaceholder")}
                className="h-9 pl-9 pr-8 text-xs"
                data-testid="wizard-picker-search-input"
              />
              {pickerSearch ? (
                <button
                  type="button"
                  onClick={() => setPickerSearch("")}
                  aria-label={t("clearSearchAria")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            {!isDoubles ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-9 text-xs"
                  disabled={filteredAvailablePlayers.length === 0}
                  onClick={handleSelectAllVisible}
                  data-testid="wizard-picker-select-all-btn"
                >
                  {t("selectAllVisible")}
                </Button>
                {selectedPickerIds.size > 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-9 text-xs"
                    onClick={() => setSelectedPickerIds(new Set())}
                  >
                    {t("clearSelection")}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  disabled={selectedPickerIds.size === 0}
                  onClick={handleAddSelectedBatch}
                  className="h-9 gap-1.5 whitespace-nowrap"
                  data-testid="wizard-add-selected-btn"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>
                    {t("addSelectedCta", { count: selectedPickerIds.size })}
                  </span>
                </Button>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={tLeagues("playerGenderLabel")}
              value={pickerGenderFilter}
              onChange={(e) =>
                setPickerGenderFilter(e.target.value as "ALL" | "M" | "F")
              }
              className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs"
              data-testid="wizard-picker-gender-filter"
            >
              <option value="ALL">{t("filterGenderAll")}</option>
              <option value="M">{tLeagues("playerGenderM")}</option>
              <option value="F">{tLeagues("playerGenderF")}</option>
            </select>

            <Input
              type="number"
              min={0}
              max={120}
              value={pickerMinAge}
              onChange={(e) => setPickerMinAge(e.target.value)}
              placeholder={t("filterMinAgePlaceholder")}
              className="h-8 w-32 text-xs"
              data-testid="wizard-picker-min-age-input"
            />
            <Input
              type="number"
              min={0}
              max={120}
              value={pickerMaxAge}
              onChange={(e) => setPickerMaxAge(e.target.value)}
              placeholder={t("filterMaxAgePlaceholder")}
              className="h-8 w-32 text-xs"
              data-testid="wizard-picker-max-age-input"
            />

            {hasPickerFilters ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-8 px-2 text-xs"
                onClick={() => {
                  setPickerSearch("");
                  setPickerGenderFilter("ALL");
                  setPickerMinAge("");
                  setPickerMaxAge("");
                }}
                data-testid="wizard-picker-clear-filters-btn"
              >
                <X className="mr-1 h-3 w-3" />
                {t("clearSelection")}
              </Button>
            ) : null}
          </div>

          {isDoubles ? (
            <div className="flex flex-wrap items-end gap-2">
              <select
                value={addPlayerId}
                onChange={(e) => setAddPlayerId(e.target.value)}
                className="flex h-9 min-w-[200px] flex-1 rounded-lg border border-input bg-background px-2.5 text-sm"
                data-testid="wizard-add-player-select"
              >
                <option value="">{t("selectPlayerAdd")}</option>
                {filteredAvailablePlayers.map((p) => (
                  <option
                    key={p.id}
                    value={p.id}
                    disabled={p.id === addPartnerId}
                  >
                    {p.displayName}
                    {p.clubName ? ` (${p.clubName})` : ""}
                    {rankingPointsMap.get(p.id)
                      ? ` · ${rankingPointsMap.get(p.id)} pts`
                      : ""}
                    {p.rating ? ` · R:${p.rating}` : ""}
                  </option>
                ))}
              </select>

              <select
                value={addPartnerId}
                onChange={(e) => setAddPartnerId(e.target.value)}
                className="flex h-9 min-w-[200px] flex-1 rounded-lg border border-input bg-background px-2.5 text-sm"
                data-testid="wizard-add-partner-select"
              >
                <option value="">{tLeagues("selectPartnerPlaceholder")}</option>
                {filteredAvailablePlayers.map((p) => (
                  <option
                    key={p.id}
                    value={p.id}
                    disabled={p.id === addPlayerId}
                  >
                    {p.displayName}
                    {p.clubName ? ` (${p.clubName})` : ""}
                    {rankingPointsMap.get(p.id)
                      ? ` · ${rankingPointsMap.get(p.id)} pts`
                      : ""}
                    {p.rating ? ` · R:${p.rating}` : ""}
                  </option>
                ))}
              </select>

              <Button
                type="button"
                size="sm"
                disabled={
                  !addPlayerId || !addPartnerId || addPartnerId === addPlayerId
                }
                onClick={handleAddParticipantPair}
                className="h-9 shrink-0 gap-1.5 whitespace-nowrap"
                data-testid="wizard-add-participant-btn"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span>{t("addParticipantCta")}</span>
              </Button>
            </div>
          ) : filteredAvailablePlayers.length === 0 ? (
            <p className="py-3 text-center text-xs text-muted-foreground">
              {t("noAvailablePlayersMatch")}
            </p>
          ) : (
            <div
              className="grid max-h-56 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3"
              data-testid="wizard-picker-list"
            >
              {filteredAvailablePlayers.map((p) => {
                const checked = selectedPickerIds.has(p.id);
                const pts = rankingPointsMap.get(p.id) ?? 0;
                return (
                  <label
                    key={p.id}
                    data-testid={`wizard-picker-item-${p.id}`}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors",
                      checked
                        ? "border-primary bg-primary/10"
                        : "border-border bg-card hover:border-primary/40"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePickerId(p.id)}
                      className="shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-foreground">
                        {p.displayName}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                        {p.clubName ? (
                          <span className="truncate">{p.clubName}</span>
                        ) : null}
                        {p.gender ? (
                          <span className="rounded bg-muted px-1 font-semibold text-foreground">
                            {p.gender}
                          </span>
                        ) : null}
                        {computeAgeFromBirthDate(p.birthDate) !== null ? (
                          <span className="tabular-nums">
                            {t("ageYearsShort", {
                              age: computeAgeFromBirthDate(p.birthDate)!
                            })}
                          </span>
                        ) : null}
                        {pts > 0 ? (
                          <span className="font-semibold text-primary tabular-nums">
                            {pts} {tLeagues("pointsUnit")}
                          </span>
                        ) : null}
                        {p.rating !== null && p.rating !== undefined ? (
                          <span className="font-semibold text-amber-300 tabular-nums">
                            R:{p.rating}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {/* Registered Draw Roster (Drag & Drop + Arrows + Seed #) */}
        <div className="space-y-1.5" data-testid="wizard-participants-list">
          {rows.map((row, idx) => {
            const p1 = playerById.get(row.leaguePlayerId);
            const p2 = row.partnerPlayerId
              ? playerById.get(row.partnerPlayerId)
              : null;
            const pts = getRowRankingScore(row);
            const rating = getRowRatingScore(row);
            return (
              <div
                key={row.leaguePlayerId}
                draggable={!isRoundRobin}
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
                data-testid={`wizard-participant-row-${row.leaguePlayerId}`}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs transition-colors",
                  !isRoundRobin && "cursor-grab active:cursor-grabbing",
                  dragOverIdx === idx && "border-primary bg-primary/10"
                )}
              >
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {!isRoundRobin ? (
                    <GripVertical className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  ) : null}
                  {!isRoundRobin ? (
                    <Badge variant="outline" className="font-mono text-[10px]">
                      #{row.seedNumber || idx + 1}
                    </Badge>
                  ) : null}
                  <span className="font-medium text-foreground">
                    {p1?.displayName ?? row.leaguePlayerId}
                    {p2 ? ` / ${p2.displayName}` : ""}
                  </span>
                  {p1?.clubName ? (
                    <span className="text-muted-foreground">({p1.clubName})</span>
                  ) : null}
                  {pts > 0 ? (
                    <Badge
                      variant="secondary"
                      className="h-4 px-1.5 text-[10px] text-primary tabular-nums"
                    >
                      {pts} {tLeagues("pointsUnit")}
                    </Badge>
                  ) : null}
                  {rating !== null ? (
                    <Badge
                      variant="outline"
                      className="h-4 border-amber-500/40 bg-amber-500/10 px-1.5 text-[10px] text-amber-300 tabular-nums"
                    >
                      R:{rating}
                    </Badge>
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
                        className="h-7 w-20 text-xs"
                        data-testid={`wizard-participant-seed-${row.leaguePlayerId}`}
                      />
                    </>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setRows((prev) => {
                        const filtered = prev.filter((_, i) => i !== idx);
                        const next = isRoundRobin
                          ? filtered
                          : reindexSeeds(filtered);
                        setAddSeed(String(next.length + 1));
                        return next;
                      })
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

      {/* Seeding Mode Info Modal */}
      {showSeedingInfo ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setShowSeedingInfo(false)}
          data-testid="wizard-seeding-info-modal"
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
