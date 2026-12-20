"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardList, Plus, Save, Trash2, UserPlus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import { CollapsibleOrganizerCard } from "./collapsible-organizer-card";
import { UsernameAutocompleteInput } from "./username-autocomplete-input";
import {
  DEFAULT_POINT_SCHEME_RULES,
  resolvePointsForPlacementClient,
  type LeagueDetailView,
  type LeaguePlayerWithHintsView,
  type PointSchemeRules,
  type StageCategoryEntryDetailView,
  type TournamentCategoryEntryStatus
} from "./league-types";

type EditableResultRow = {
  key: string;
  leaguePlayerId: string;
  partnerPlayerId: string;
  placement: number;
  pointsAwarded: number;
  pointsManuallyEdited: boolean;
  isWalkover: boolean;
};

type OrganizerResultsEditorProps = {
  league: LeagueDetailView;
  players: LeaguePlayerWithHintsView[];
  selectedSeasonId: string;
  open?: boolean | undefined;
  onToggleOpen?: (() => void) | undefined;
  onPlayerCreated: (player: LeaguePlayerWithHintsView) => void;
  onPublished: () => Promise<void>;
};

export function OrganizerResultsEditor({
  league,
  players,
  selectedSeasonId,
  open,
  onToggleOpen,
  onPlayerCreated,
  onPublished
}: OrganizerResultsEditorProps) {
  const t = useTranslations("leagues");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const toggleOpen = onToggleOpen ?? (() => setInternalOpen((prev) => !prev));

  const season = useMemo(
    () =>
      league.seasons.find((s) => s.id === selectedSeasonId) ??
      league.seasons[0] ??
      null,
    [league.seasons, selectedSeasonId]
  );

  const stages = useMemo(
    () =>
      league.stages.filter((s) => !season || s.seasonId === season.id),
    [league.stages, season]
  );

  const categories = season?.categories ?? [];

  const [stageId, setStageId] = useState<string>(stages[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState<string>(categories[0]?.id ?? "");
  const [entryStatus, setEntryStatus] =
    useState<TournamentCategoryEntryStatus>("ACTIVE");
  const [schemeRules, setSchemeRules] = useState<PointSchemeRules>(
    league.pointSchemes.find((s) => s.isDefault)?.rules ??
      DEFAULT_POINT_SCHEME_RULES
  );
  const [rows, setRows] = useState<EditableResultRow[]>([]);
  const [isLoadingEntry, setIsLoadingEntry] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Quick-create canonical player state
  const [showQuickCreate, setShowQuickCreate] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [quickClub, setQuickClub] = useState("");
  const [quickUsername, setQuickUsername] = useState("");
  const [isCreatingPlayer, setIsCreatingPlayer] = useState(false);

  useEffect(() => {
    if (stages.length > 0 && !stages.some((s) => s.id === stageId)) {
      setStageId(stages[0]!.id);
    }
  }, [stages, stageId]);

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.id === categoryId)) {
      setCategoryId(categories[0]!.id);
    }
  }, [categories, categoryId]);

  const activeCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? null,
    [categories, categoryId]
  );
  const isDoubles = activeCategory?.matchFormat === "DOUBLES";

  useEffect(() => {
    let active = true;
    async function loadEntry() {
      if (!stageId || !categoryId) return;
      setIsLoadingEntry(true);
      setFeedback(null);
      try {
        const token = await getToken();
        const res = await fetch(
          `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/stages/${encodeURIComponent(stageId)}/categories/${encodeURIComponent(categoryId)}/results`,
          {
            headers: {
              "x-locale": locale,
              ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            cache: "no-store"
          }
        );
        if (!active || !res.ok) return;
        const data = (await res.json()) as StageCategoryEntryDetailView;
        setEntryStatus(data.status);
        setSchemeRules(data.pointSchemeSnapshot);
        setRows(
          data.results.map((r, idx) => ({
            key: `${r.id || idx}-${r.leaguePlayerId}`,
            leaguePlayerId: r.leaguePlayerId,
            partnerPlayerId: r.partnerPlayerId ?? "",
            placement: r.placement,
            pointsAwarded: r.pointsAwarded,
            pointsManuallyEdited: false,
            isWalkover: r.isWalkover
          }))
        );
      } finally {
        if (active) setIsLoadingEntry(false);
      }
    }

    void loadEntry();
    return () => {
      active = false;
    };
  }, [league.id, stageId, categoryId, getToken, locale]);

  // Compute all selected player IDs to strictly prevent duplicate canonical players
  const playerUsageCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of rows) {
      if (row.leaguePlayerId) {
        counts.set(row.leaguePlayerId, (counts.get(row.leaguePlayerId) ?? 0) + 1);
      }
      if (isDoubles && row.partnerPlayerId) {
        counts.set(
          row.partnerPlayerId,
          (counts.get(row.partnerPlayerId) ?? 0) + 1
        );
      }
    }
    return counts;
  }, [rows, isDoubles]);

  const hasDuplicatePlayers = Array.from(playerUsageCount.values()).some(
    (count) => count > 1
  );

  const handleAddRow = () => {
    const nextPlacement =
      rows.length === 0 ? 1 : Math.max(...rows.map((r) => r.placement)) + 1;
    setRows((prev) => [
      ...prev,
      {
        key: crypto.randomUUID(),
        leaguePlayerId: "",
        partnerPlayerId: "",
        placement: nextPlacement,
        pointsAwarded: resolvePointsForPlacementClient(
          nextPlacement,
          false,
          schemeRules
        ),
        pointsManuallyEdited: false,
        isWalkover: false
      }
    ]);
  };

  const updateRow = (
    key: string,
    patch: Partial<EditableResultRow>
  ) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        const next = { ...row, ...patch };
        if (next.isWalkover) {
          next.pointsAwarded = 0;
        } else if (
          (patch.placement !== undefined || patch.isWalkover !== undefined) &&
          !next.pointsManuallyEdited
        ) {
          next.pointsAwarded = resolvePointsForPlacementClient(
            next.placement,
            false,
            schemeRules
          );
        }
        return next;
      })
    );
  };

  const updateRulePlacement = (rankKey: string, nextValue: number) => {
    const nextRules: PointSchemeRules = {
      ...schemeRules,
      placements: {
        ...schemeRules.placements,
        [rankKey]: Math.max(0, Math.trunc(nextValue))
      }
    };
    setSchemeRules(nextRules);
    setRows((prev) =>
      prev.map((row) =>
        row.pointsManuallyEdited || row.isWalkover
          ? row
          : {
              ...row,
              pointsAwarded: resolvePointsForPlacementClient(
                row.placement,
                false,
                nextRules
              )
            }
      )
    );
  };

  const handleQuickCreatePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName.trim()) return;
    setIsCreatingPlayer(true);
    try {
      const token = await getToken();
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
            displayName: quickName.trim(),
            ...(quickClub.trim() ? { clubName: quickClub.trim() } : {}),
            ...(quickUsername.trim()
              ? { username: quickUsername.trim().replace(/^@+/, "") }
              : {})
          })
        }
      );
      if (res.ok) {
        const created = (await res.json()) as LeaguePlayerWithHintsView;
        onPlayerCreated({ ...created, potentialDuplicates: [] });
        setQuickName("");
        setQuickClub("");
        setQuickUsername("");
        setShowQuickCreate(false);
      }
    } finally {
      setIsCreatingPlayer(false);
    }
  };

  const handlePublishResults = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stageId || !categoryId || hasDuplicatePlayers) return;
    setIsPublishing(true);
    setFeedback(null);
    try {
      const token = await getToken();
      const validRows = rows.filter((r) => Boolean(r.leaguePlayerId));
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/stages/${encodeURIComponent(stageId)}/categories/${encodeURIComponent(categoryId)}/results`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            status: entryStatus,
            pointSchemeSnapshot: schemeRules,
            publishStage: true,
            results:
              entryStatus === "CANCELLED_NO_QUORUM"
                ? []
                : validRows.map((r) => ({
                    leaguePlayerId: r.leaguePlayerId,
                    ...(isDoubles && r.partnerPlayerId
                      ? { partnerPlayerId: r.partnerPlayerId }
                      : {}),
                    placement: r.placement,
                    pointsAwarded: r.isWalkover ? 0 : r.pointsAwarded,
                    isWalkover: r.isWalkover
                  }))
          })
        }
      );

      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: { details?: { message?: string }; code?: string };
        } | null;
        setFeedback({
          type: "error",
          text: err?.error?.details?.message ?? err?.error?.code ?? "Save failed"
        });
        return;
      }

      setFeedback({ type: "success", text: t("resultsPublishedSuccess") });
      await onPublished();
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <CollapsibleOrganizerCard
      testId="organizer-results-editor"
      title={t("resultsEditorTitle")}
      subtitle={t("resultsEditorSubtitle")}
      icon={<ClipboardList className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />}
      open={isOpen}
      onToggle={toggleOpen}
    >
      {stages.length === 0 || categories.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noStandingsYet")}</p>
      ) : (
        <form onSubmit={handlePublishResults} className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="space-y-1">
            <span className="text-xs font-medium">{t("stageLabel")}</span>
            <select
              value={stageId}
              onChange={(e) => setStageId(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              data-testid="editor-stage-select"
            >
              {stages.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-xs font-medium">{t("categoryLabel")}</span>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              data-testid="editor-category-select"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} ({cat.matchFormat})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-xs font-medium">
              {t("categoryStatusLabel")}
            </span>
            <select
              value={entryStatus}
              onChange={(e) =>
                setEntryStatus(e.target.value as TournamentCategoryEntryStatus)
              }
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              data-testid="editor-status-select"
            >
              <option value="ACTIVE">{t("statusActive")}</option>
              <option value="CANCELLED_NO_QUORUM">
                {t("statusCancelledNoQuorum")}
              </option>
            </select>
          </label>
        </div>

        {/* Point Scheme Snapshot Editor */}
        <div className="rounded-xl border border-border bg-muted p-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("pointSchemeRulesTitle")}
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {Object.entries(schemeRules.placements)
              .sort((a, b) => Number(a[0]) - Number(b[0]))
              .map(([rankKey, pts]) => (
                <label key={rankKey} className="space-y-1">
                  <span className="text-xs text-muted-foreground">
                    #{rankKey}
                  </span>
                  <Input
                    type="number"
                    min={0}
                    value={pts}
                    onChange={(e) =>
                      updateRulePlacement(rankKey, Number(e.target.value))
                    }
                    className="h-9"
                  />
                </label>
              ))}
            <label className="space-y-1">
              <span className="text-xs text-muted-foreground">
                {t("participationPointsLabel")}
              </span>
              <Input
                type="number"
                min={0}
                value={schemeRules.participation}
                onChange={(e) =>
                  setSchemeRules((prev) => ({
                    ...prev,
                    participation: Math.max(0, Math.trunc(Number(e.target.value)))
                  }))
                }
                className="h-9"
              />
            </label>
          </div>
        </div>

        {entryStatus === "ACTIVE" ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleAddRow}
                  data-testid="editor-add-row-btn"
                  className="gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("addResultRow")}</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowQuickCreate((prev) => !prev)}
                  data-testid="editor-quick-create-toggle"
                  className="gap-1.5"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>{t("quickCreatePlayerCta")}</span>
                </Button>
              </div>
              {activeCategory ? (
                <Badge variant="outline">
                  {activeCategory.matchFormat === "DOUBLES"
                    ? t("formatDoubles")
                    : t("formatSingles")}
                </Badge>
              ) : null}
            </div>

            {showQuickCreate ? (
              <div className="grid gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
                <Input
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  placeholder={t("quickCreatePlayerName")}
                  data-testid="quick-player-name-input"
                />
                <Input
                  value={quickClub}
                  onChange={(e) => setQuickClub(e.target.value)}
                  placeholder={t("quickCreatePlayerClub")}
                  data-testid="quick-player-club-input"
                />
                <UsernameAutocompleteInput
                  value={quickUsername}
                  onChange={setQuickUsername}
                  testIdPrefix="quick-player-username"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={isCreatingPlayer || !quickName.trim()}
                  onClick={(e) => void handleQuickCreatePlayer(e)}
                  data-testid="quick-player-save-btn"
                >
                  {t("saveQuickPlayer")}
                </Button>
              </div>
            ) : null}

            {hasDuplicatePlayers ? (
              <div
                className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                data-testid="editor-duplicate-player-warning"
              >
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{t("duplicatePlayerWarning")}</span>
              </div>
            ) : null}

            {isLoadingEntry ? (
              <div className="h-24 animate-pulse rounded-lg bg-muted" />
            ) : (
              <div className="space-y-2">
                {rows.map((row, idx) => {
                  const usedElsewhere = new Set<string>();
                  for (const other of rows) {
                    if (other.key !== row.key) {
                      if (other.leaguePlayerId) usedElsewhere.add(other.leaguePlayerId);
                      if (isDoubles && other.partnerPlayerId) {
                        usedElsewhere.add(other.partnerPlayerId);
                      }
                    }
                  }

                  return (
                    <div
                      key={row.key}
                      data-testid={`editor-result-row-${idx}`}
                      className="grid grid-cols-1 items-center gap-2 rounded-lg border border-border bg-card p-3 md:grid-cols-[90px_1fr_auto_90px_70px_40px]"
                    >
                      <Input
                        type="number"
                        min={1}
                        value={row.placement}
                        onChange={(e) =>
                          updateRow(row.key, {
                            placement: Math.max(1, Number(e.target.value))
                          })
                        }
                        aria-label={t("placementColumn")}
                        className="h-9"
                        data-testid={`editor-row-placement-${idx}`}
                      />

                      <div className="grid gap-2 sm:grid-cols-2">
                        <select
                          value={row.leaguePlayerId}
                          onChange={(e) =>
                            updateRow(row.key, { leaguePlayerId: e.target.value })
                          }
                          className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                          data-testid={`editor-row-player-${idx}`}
                        >
                          <option value="">{t("selectPlayerPlaceholder")}</option>
                          {players.map((p) => {
                            const disabled =
                              usedElsewhere.has(p.id) ||
                              (isDoubles && row.partnerPlayerId === p.id);
                            return (
                              <option key={p.id} value={p.id} disabled={disabled}>
                                {p.displayName}
                                {p.clubName ? ` (${p.clubName})` : ""}
                              </option>
                            );
                          })}
                        </select>

                        {isDoubles ? (
                          <select
                            value={row.partnerPlayerId}
                            onChange={(e) =>
                              updateRow(row.key, { partnerPlayerId: e.target.value })
                            }
                            className="flex h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                            data-testid={`editor-row-partner-${idx}`}
                          >
                            <option value="">
                              {t("selectPartnerPlaceholder")}
                            </option>
                            {players.map((p) => {
                              const disabled =
                                usedElsewhere.has(p.id) ||
                                row.leaguePlayerId === p.id;
                              return (
                                <option
                                  key={p.id}
                                  value={p.id}
                                  disabled={disabled}
                                >
                                  {p.displayName}
                                  {p.clubName ? ` (${p.clubName})` : ""}
                                </option>
                              );
                            })}
                          </select>
                        ) : null}
                      </div>

                      <span className="hidden md:inline text-xs text-muted-foreground">
                        {t("pointsUnit")}
                      </span>

                      <Input
                        type="number"
                        min={0}
                        value={row.pointsAwarded}
                        disabled={row.isWalkover}
                        onChange={(e) =>
                          updateRow(row.key, {
                            pointsAwarded: Math.max(0, Number(e.target.value)),
                            pointsManuallyEdited: true
                          })
                        }
                        aria-label={t("pointsColumn")}
                        className="h-9"
                        data-testid={`editor-row-points-${idx}`}
                      />

                      <label className="inline-flex items-center gap-1.5 text-xs">
                        <input
                          type="checkbox"
                          checked={row.isWalkover}
                          onChange={(e) =>
                            updateRow(row.key, { isWalkover: e.target.checked })
                          }
                          data-testid={`editor-row-wo-${idx}`}
                        />
                        <span>{t("walkoverColumn")}</span>
                      </label>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          setRows((prev) => prev.filter((r) => r.key !== row.key))
                        }
                      >
                        <Trash2 className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {feedback ? (
          <div
            data-testid="editor-feedback-banner"
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
              feedback.type === "success"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-destructive/40 bg-destructive/10 text-destructive"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : null}
            <span>{feedback.text}</span>
          </div>
        ) : null}

        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={isPublishing || hasDuplicatePlayers}
            data-testid="editor-publish-results-btn"
            className="gap-2"
          >
            <Save className="h-4 w-4" />
            <span>
              {isPublishing ? t("publishingResults") : t("publishResultsCta")}
            </span>
          </Button>
        </div>
      </form>
      )}
    </CollapsibleOrganizerCard>
  );
}
