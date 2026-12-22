"use client";

import React, { useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Coins,
  ExternalLink,
  GitMerge,
  Layers,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Unlink,
  UserPlus,
  Users
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { TournamentManagers } from "@/components/tournaments/tournament-managers";
import { ConfirmDeleteModal } from "@/components/shared/confirm-delete-modal";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { DateTimePickerInput } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { dispatchWalletUpdated } from "@/components/wallet/wallet-balance-badge";
import { getApiBaseUrl } from "@/lib/api/config";
import { formatLocaleDate } from "@/lib/date-format";
import { cn } from "@/lib/utils";
import { CollapsibleOrganizerCard } from "./collapsible-organizer-card";
import { UsernameAutocompleteInput } from "./username-autocomplete-input";
import {
  TOURNAMENT_CREATE_COIN_COST,
  type LeagueCategoryView,
  type LeagueDetailView,
  type LeagueMatchFormat,
  type LeaguePlayerGender,
  type LeaguePlayerWithHintsView,
  type LeagueSeasonView,
  type LeagueVisibility,
  type MergeConflictResolution,
  type MergePreviewView,
  type TournamentMode,
  type TournamentStageView,
  type TournamentStatus
} from "./league-types";

type OrganizerSetupPanelProps = {
  league: LeagueDetailView;
  players: LeaguePlayerWithHintsView[];
  selectedSeasonId: string;
  resultsEditor?:
    | ((props: { open: boolean; onToggle: () => void }) => React.ReactNode)
    | undefined;
  onSelectSeason?: (seasonId: string) => void;
  onOpenStageBrackets?: (stageId: string) => void;
  onLeagueDeleted?: () => void;
  onRefreshLeague: () => Promise<void>;
};

type PendingDeleteTarget =
  | { kind: "LEAGUE"; id: string; label: string }
  | { kind: "SEASON"; id: string; label: string }
  | { kind: "CATEGORY"; seasonId: string; id: string; label: string }
  | { kind: "STAGE"; id: string; label: string }
  | { kind: "PLAYER"; id: string; label: string };

const toLocalDatetimeValue = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "2026-08-15T09:00";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function getTodayLocalDateTime(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T09:00`;
}

export function OrganizerSetupPanel({
  league,
  players,
  selectedSeasonId,
  resultsEditor,
  onSelectSeason,
  onOpenStageBrackets,
  onLeagueDeleted,
  onRefreshLeague
}: OrganizerSetupPanelProps) {
  const t = useTranslations("leagues");
  const tTournaments = useTranslations("tournaments");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();

  const [openCards, setOpenCards] = useState({
    billing: false,
    seasons: false,
    stages: false,
    results: false,
    roster: false
  });
  const toggleCard = (key: keyof typeof openCards) =>
    setOpenCards((prev) => ({ ...prev, [key]: !prev[key] }));
  const allOpen = Object.values(openCards).every(Boolean);
  const toggleAllCards = () => {
    const next = !allOpen;
    setOpenCards({
      billing: next,
      seasons: next,
      stages: next,
      results: next,
      roster: next
    });
  };

  const activeSeason =
    league.seasons.find((s) => s.id === selectedSeasonId) ??
    league.seasons.find((s) => s.isActive) ??
    league.seasons[0] ??
    null;

  // Confirmation modal state
  const [pendingDelete, setPendingDelete] =
    useState<PendingDeleteTarget | null>(null);
  const [isDeletingTarget, setIsDeletingTarget] = useState(false);

  // League settings & billing state
  const [isRenewing, setIsRenewing] = useState(false);
  const [billingMessage, setBillingMessage] = useState<string | null>(null);
  const [billingInsufficient, setBillingInsufficient] = useState(false);
  const [editingLeague, setEditingLeague] = useState(false);
  const [leagueNameEdit, setLeagueNameEdit] = useState(league.name);
  const [leagueDescEdit, setLeagueDescEdit] = useState(league.description ?? "");
  const [leagueVisEdit, setLeagueVisEdit] = useState<LeagueVisibility>(
    league.visibility
  );
  const [isSavingLeague, setIsSavingLeague] = useState(false);
  const [leagueFeedback, setLeagueFeedback] = useState<string | null>(null);

  // Season & category state
  const [newSeasonName, setNewSeasonName] = useState("");
  const [editingSeasonId, setEditingSeasonId] = useState<string | null>(null);
  const [seasonNameEdit, setSeasonNameEdit] = useState("");
  const [seasonActiveEdit, setSeasonActiveEdit] = useState(false);
  const [isSavingSeason, setIsSavingSeason] = useState(false);

  const [catCode, setCatCode] = useState("");
  const [catName, setCatName] = useState("");
  const [catFormat, setCatFormat] = useState<LeagueMatchFormat>("SINGLES");
  const [catAwardsPrizes, setCatAwardsPrizes] = useState(true);

  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catCodeEdit, setCatCodeEdit] = useState("");
  const [catNameEdit, setCatNameEdit] = useState("");
  const [catFormatEdit, setCatFormatEdit] =
    useState<LeagueMatchFormat>("SINGLES");
  const [catAwardsEdit, setCatAwardsEdit] = useState(true);
  const [isSavingCat, setIsSavingCat] = useState(false);

  // Stage creation & edit state
  const [stageNumber, setStageNumber] = useState(
    String((league.stages.length || 0) + 1)
  );
  const [stageName, setStageName] = useState("");
  const [stageLocation, setStageLocation] = useState("");
  const [stageStartsAt, setStageStartsAt] = useState(getTodayLocalDateTime);
  const [stageMode, setStageMode] = useState<TournamentMode>("MANUAL_RESULTS");
  const [isCreatingStage, setIsCreatingStage] = useState(false);
  const [stageFeedback, setStageFeedback] = useState<string | null>(null);
  const [stageInsufficient, setStageInsufficient] = useState(false);

  const [editingStageId, setEditingStageId] = useState<string | null>(null);
  const [stageNumEdit, setStageNumEdit] = useState("");
  const [stageNameEdit, setStageNameEdit] = useState("");
  const [stageLocEdit, setStageLocEdit] = useState("");
  const [stageStartsEdit, setStageStartsEdit] = useState(getTodayLocalDateTime);
  const [stageModeEdit, setStageModeEdit] =
    useState<TournamentMode>("MANUAL_RESULTS");
  const [stageStatusEdit, setStageStatusEdit] =
    useState<TournamentStatus>("DRAFT");
  const [isSavingStage, setIsSavingStage] = useState(false);

  // Player roster, search, edit & linking state
  const [rosterSearch, setRosterSearch] = useState("");
  const [newPlayerName, setNewPlayerName] = useState("");
  const [newPlayerClub, setNewPlayerClub] = useState("");
  const [newPlayerBirthDate, setNewPlayerBirthDate] = useState("");
  const [newPlayerGender, setNewPlayerGender] = useState<"" | LeaguePlayerGender>("");
  const [newPlayerRating, setNewPlayerRating] = useState("");
  const [newPlayerUsername, setNewPlayerUsername] = useState("");
  const [isCreatingPlayer, setIsCreatingPlayer] = useState(false);
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [playerNameEdit, setPlayerNameEdit] = useState("");
  const [playerClubEdit, setPlayerClubEdit] = useState("");
  const [playerAffilEdit, setPlayerAffilEdit] = useState("");
  const [playerBirthDateEdit, setPlayerBirthDateEdit] = useState("");
  const [playerGenderEdit, setPlayerGenderEdit] = useState<"" | LeaguePlayerGender>("");
  const [playerRatingEdit, setPlayerRatingEdit] = useState("");
  const [isSavingPlayer, setIsSavingPlayer] = useState(false);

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

  const seasonStages = useMemo(
    () =>
      league.stages
        .filter((st) => !activeSeason || st.seasonId === activeSeason.id)
        .slice()
        .sort(
          (a, b) =>
            (a.stageNumber ?? 999) - (b.stageNumber ?? 999) ||
            new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
        ),
    [league.stages, activeSeason]
  );

  const filteredPlayers = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        (p.clubName ?? "").toLowerCase().includes(q) ||
        (p.affiliation ?? "").toLowerCase().includes(q) ||
        (p.linkedUsername ?? "").toLowerCase().includes(q)
    );
  }, [players, rosterSearch]);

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

  const handleSaveLeague = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leagueNameEdit.trim()) return;
    setIsSavingLeague(true);
    setLeagueFeedback(null);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            name: leagueNameEdit.trim(),
            description: leagueDescEdit.trim() || null,
            visibility: leagueVisEdit
          })
        }
      );
      if (res.ok) {
        setEditingLeague(false);
        setLeagueFeedback(t("leagueUpdatedSuccess"));
        await onRefreshLeague();
      }
    } finally {
      setIsSavingLeague(false);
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
      const created = (await res.json()) as LeagueSeasonView;
      setNewSeasonName("");
      onSelectSeason?.(created.id);
      await onRefreshLeague();
    }
  };

  const startEditSeason = (season: LeagueSeasonView) => {
    setEditingSeasonId(season.id);
    setSeasonNameEdit(season.name);
    setSeasonActiveEdit(season.isActive);
  };

  const handleSaveSeason = async (seasonId: string) => {
    if (!seasonNameEdit.trim()) return;
    setIsSavingSeason(true);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/seasons/${encodeURIComponent(seasonId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            name: seasonNameEdit.trim(),
            isActive: seasonActiveEdit
          })
        }
      );
      if (res.ok) {
        setEditingSeasonId(null);
        await onRefreshLeague();
      }
    } finally {
      setIsSavingSeason(false);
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

  const startEditCategory = (cat: LeagueCategoryView) => {
    setEditingCatId(cat.id);
    setCatCodeEdit(cat.code);
    setCatNameEdit(cat.name);
    setCatFormatEdit(cat.matchFormat);
    setCatAwardsEdit(cat.awardsYearEndPrizes);
  };

  const handleSaveCategory = async (categoryId: string) => {
    if (!activeSeason || !catCodeEdit.trim() || !catNameEdit.trim()) return;
    setIsSavingCat(true);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/seasons/${encodeURIComponent(activeSeason.id)}/categories/${encodeURIComponent(categoryId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            code: catCodeEdit.trim().toUpperCase(),
            name: catNameEdit.trim(),
            matchFormat: catFormatEdit,
            awardsYearEndPrizes: catAwardsEdit
          })
        }
      );
      if (res.ok) {
        setEditingCatId(null);
        await onRefreshLeague();
      }
    } finally {
      setIsSavingCat(false);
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

  const startEditStage = (st: TournamentStageView) => {
    setEditingStageId(st.id);
    setStageNumEdit(st.stageNumber ? String(st.stageNumber) : "");
    setStageNameEdit(st.name);
    setStageLocEdit(st.location ?? "");
    setStageStartsEdit(toLocalDatetimeValue(st.startsAt));
    setStageModeEdit(st.mode);
    setStageStatusEdit(st.status);
  };

  const handleSaveStage = async (tournamentId: string) => {
    if (!stageNameEdit.trim()) return;
    setIsSavingStage(true);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/stages/${encodeURIComponent(tournamentId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            stageNumber: stageNumEdit ? Number(stageNumEdit) : null,
            name: stageNameEdit.trim(),
            location: stageLocEdit.trim() || null,
            startsAt: new Date(stageStartsEdit).toISOString(),
            mode: stageModeEdit,
            status: stageStatusEdit
          })
        }
      );
      if (res.ok) {
        setEditingStageId(null);
        await onRefreshLeague();
      }
    } finally {
      setIsSavingStage(false);
    }
  };

  const startEditPlayer = (player: LeaguePlayerWithHintsView) => {
    setEditingPlayerId(player.id);
    setPlayerNameEdit(player.displayName);
    setPlayerClubEdit(player.clubName ?? "");
    setPlayerAffilEdit(player.affiliation ?? "");
    setPlayerBirthDateEdit(player.birthDate ?? "");
    setPlayerGenderEdit(player.gender ?? "");
    setPlayerRatingEdit(
      player.rating !== null && player.rating !== undefined
        ? String(player.rating)
        : ""
    );
  };

  const handleSavePlayer = async (playerId: string) => {
    if (!playerNameEdit.trim()) return;
    setIsSavingPlayer(true);
    setRosterFeedback(null);
    setRosterError(null);
    try {
      const token = await getToken();
      const parsedRating = playerRatingEdit.trim()
        ? Math.max(0, Math.min(9999, Math.trunc(Number(playerRatingEdit))))
        : null;
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/players/${encodeURIComponent(playerId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            displayName: playerNameEdit.trim(),
            clubName: playerClubEdit.trim() || null,
            affiliation: playerAffilEdit.trim() || null,
            birthDate: playerBirthDateEdit.trim() || null,
            gender: playerGenderEdit || null,
            rating:
              parsedRating !== null && Number.isFinite(parsedRating)
                ? parsedRating
                : null
          })
        }
      );
      if (res.ok) {
        setEditingPlayerId(null);
        setRosterFeedback(t("playerUpdatedSuccess"));
        await onRefreshLeague();
      } else {
        const err = (await res.json().catch(() => null)) as {
          error?: { code?: string; details?: { message?: string } };
        } | null;
        setRosterError(
          err?.error?.details?.message ?? err?.error?.code ?? "Update failed"
        );
      }
    } finally {
      setIsSavingPlayer(false);
    }
  };

  const executeConfirmedDelete = async () => {
    if (!pendingDelete) return;
    setIsDeletingTarget(true);
    setRosterError(null);
    setRosterFeedback(null);
    try {
      const token = await getToken();
      const headers = {
        "x-locale": locale,
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      };

      if (pendingDelete.kind === "LEAGUE") {
        const res = await fetch(
          `${getApiBaseUrl()}/leagues/${encodeURIComponent(pendingDelete.id)}`,
          { method: "DELETE", headers }
        );
        if (res.ok) {
          setPendingDelete(null);
          onLeagueDeleted?.();
          return;
        }
      } else if (pendingDelete.kind === "SEASON") {
        const res = await fetch(
          `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/seasons/${encodeURIComponent(pendingDelete.id)}`,
          { method: "DELETE", headers }
        );
        if (res.ok) {
          const remaining = league.seasons.filter(
            (s) => s.id !== pendingDelete.id
          );
          if (remaining[0]) onSelectSeason?.(remaining[0].id);
          setPendingDelete(null);
          await onRefreshLeague();
        }
      } else if (pendingDelete.kind === "CATEGORY") {
        const res = await fetch(
          `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/seasons/${encodeURIComponent(pendingDelete.seasonId)}/categories/${encodeURIComponent(pendingDelete.id)}`,
          { method: "DELETE", headers }
        );
        if (res.ok) {
          setPendingDelete(null);
          await onRefreshLeague();
        }
      } else if (pendingDelete.kind === "STAGE") {
        const res = await fetch(
          `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/stages/${encodeURIComponent(pendingDelete.id)}`,
          { method: "DELETE", headers }
        );
        if (res.ok) {
          setPendingDelete(null);
          await onRefreshLeague();
        }
      } else if (pendingDelete.kind === "PLAYER") {
        const res = await fetch(
          `${getApiBaseUrl()}/leagues/${encodeURIComponent(league.id)}/players/${encodeURIComponent(pendingDelete.id)}`,
          { method: "DELETE", headers }
        );
        if (res.ok) {
          setPendingDelete(null);
          setRosterFeedback(t("playerDeletedSuccess"));
          await onRefreshLeague();
        } else {
          const payload = (await res.json().catch(() => null)) as {
            error?: { code?: string; details?: { message?: string } };
          } | null;
          setRosterError(
            payload?.error?.code === "LEAGUE_PLAYER_LINKED_DELETE_FORBIDDEN"
              ? t("linkedPlayerDeleteTooltip")
              : (payload?.error?.details?.message ??
                  payload?.error?.code ??
                  "Delete failed")
          );
          setPendingDelete(null);
        }
      }
    } finally {
      setIsDeletingTarget(false);
    }
  };

  const handlePreviewMerge = async (
    overrideSourceId?: string,
    overrideTargetId?: string
  ) => {
    const srcId = overrideSourceId ?? sourcePlayerId;
    const tgtId = overrideTargetId ?? targetPlayerId;
    if (!srcId || !tgtId || srcId === tgtId) return;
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
        setMergePreview((await res.json()) as MergePreviewView);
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
            ...(newPlayerBirthDate.trim()
              ? { birthDate: newPlayerBirthDate.trim() }
              : {}),
            ...(newPlayerGender ? { gender: newPlayerGender } : {}),
            ...(newPlayerRating.trim() &&
            Number.isFinite(Number(newPlayerRating))
              ? {
                  rating: Math.max(
                    0,
                    Math.min(9999, Math.trunc(Number(newPlayerRating)))
                  )
                }
              : {}),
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
      setNewPlayerBirthDate("");
      setNewPlayerGender("");
      setNewPlayerRating("");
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

  const confirmModalCopy = useMemo(() => {
    if (!pendingDelete) {
      return { title: "", description: "", targetName: "" };
    }
    if (pendingDelete.kind === "LEAGUE") {
      return {
        title: t("deleteLeagueConfirmTitle"),
        description: t("deleteLeagueConfirmDesc"),
        targetName: pendingDelete.label
      };
    }
    if (pendingDelete.kind === "SEASON") {
      return {
        title: t("deleteSeasonConfirmTitle"),
        description: t("deleteSeasonConfirmDesc"),
        targetName: pendingDelete.label
      };
    }
    if (pendingDelete.kind === "CATEGORY") {
      return {
        title: t("deleteCategoryConfirmTitle"),
        description: t("deleteCategoryConfirmDesc"),
        targetName: pendingDelete.label
      };
    }
    if (pendingDelete.kind === "STAGE") {
      return {
        title: t("deleteStageConfirmTitle"),
        description: t("deleteStageConfirmDesc"),
        targetName: pendingDelete.label
      };
    }
    return {
      title: t("deletePlayerConfirmTitle"),
      description: t("deletePlayerConfirmDesc"),
      targetName: pendingDelete.label
    };
  }, [pendingDelete, t]);

  return (
    <div className="space-y-6" data-testid="organizer-setup-panel">
      <ConfirmDeleteModal
        open={Boolean(pendingDelete)}
        title={confirmModalCopy.title}
        description={confirmModalCopy.description}
        targetName={confirmModalCopy.targetName}
        cancelLabel={t("confirmDeleteCancel")}
        confirmLabel={t("confirmDeleteSubmit")}
        deletingLabel={t("confirmDeleteDeleting")}
        isDeleting={isDeletingTarget}
        onCancel={() => !isDeletingTarget && setPendingDelete(null)}
        onConfirm={executeConfirmedDelete}
      />

      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={toggleAllCards}
          data-testid="organizer-toggle-all-cards-btn"
        >
          {allOpen ? t("collapseAllCards") : t("expandAllCards")}
        </Button>
      </div>

      {/* Billing & League Settings Card */}
      <CollapsibleOrganizerCard
        testId="organizer-card-billing"
        title={t("organizerBillingTitle")}
        subtitle={
          league.billingExpiresAt
            ? t("billingExpiresOn", {
                date: dateFormatter.format(new Date(league.billingExpiresAt))
              })
            : undefined
        }
        icon={<Coins className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />}
        headerRight={
          <Badge
            variant={
              league.billingStatus === "ACTIVE" ? "success" : "destructive"
            }
          >
            {league.billingStatus === "ACTIVE"
              ? t("billingActive")
              : t("billingExpired")}
          </Badge>
        }
        open={openCards.billing}
        onToggle={() => toggleCard("billing")}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            {billingMessage ? (
              <p className="text-xs text-emerald-300">{billingMessage}</p>
            ) : null}
            {leagueFeedback ? (
              <p className="text-xs text-emerald-300">{leagueFeedback}</p>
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

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setLeagueNameEdit(league.name);
                setLeagueDescEdit(league.description ?? "");
                setLeagueVisEdit(league.visibility);
                setEditingLeague((prev) => !prev);
              }}
              data-testid="edit-league-toggle-btn"
              className="gap-1.5"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{t("editLeagueCta")}</span>
            </Button>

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

            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() =>
                setPendingDelete({
                  kind: "LEAGUE",
                  id: league.id,
                  label: league.name
                })
              }
              data-testid="delete-league-btn"
              className="gap-1.5"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t("deleteLeagueCta")}</span>
            </Button>
          </div>
        </div>

        {editingLeague ? (
          <form
            onSubmit={handleSaveLeague}
            className="grid gap-3 rounded-xl border border-border bg-muted p-3.5 sm:grid-cols-2"
            data-testid="edit-league-form"
          >
            <Input
              required
              minLength={3}
              value={leagueNameEdit}
              onChange={(e) => setLeagueNameEdit(e.target.value)}
              placeholder={t("leagueNameLabel")}
              data-testid="edit-league-name-input"
            />
            <select
              value={leagueVisEdit}
              onChange={(e) =>
                setLeagueVisEdit(e.target.value as LeagueVisibility)
              }
              className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm"
              data-testid="edit-league-visibility-select"
            >
              <option value="PUBLIC">{t("visibilityPublic")}</option>
              <option value="PRIVATE">{t("visibilityPrivate")}</option>
            </select>
            <Input
              value={leagueDescEdit}
              onChange={(e) => setLeagueDescEdit(e.target.value)}
              placeholder={t("leagueDescLabel")}
              className="sm:col-span-2"
              data-testid="edit-league-desc-input"
            />
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingLeague(false)}
              >
                {t("cancelCreate")}
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSavingLeague}
                data-testid="edit-league-save-btn"
              >
                {t("saveLeagueCta")}
              </Button>
            </div>
          </form>
        ) : null}
      </CollapsibleOrganizerCard>

      <div className="grid gap-6 lg:grid-cols-2 items-start">
        {/* Seasons & Categories Management */}
        <CollapsibleOrganizerCard
          testId="organizer-card-seasons"
          title={t("seasonsAndCategoriesTitle")}
          icon={<Layers className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />}
          headerRight={
            <Badge variant="secondary">{league.seasons.length}</Badge>
          }
          open={openCards.seasons}
          onToggle={() => toggleCard("seasons")}
        >

          <form onSubmit={handleCreateSeason} className="flex gap-2">
            <Input
              value={newSeasonName}
              onChange={(e) => setNewSeasonName(e.target.value)}
              placeholder={t("newSeasonPlaceholder")}
              className="flex-1"
              data-testid="new-season-name-input"
            />
            <Button
              type="submit"
              size="sm"
              variant="outline"
              data-testid="add-season-btn"
            >
              <Plus className="h-3.5 w-3.5 mr-1" />
              {t("addSeason")}
            </Button>
          </form>

          {/* Seasons Management List */}
          <div className="space-y-1.5" data-testid="seasons-management-list">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {t("seasonsListTitle")} ({league.seasons.length})
            </p>
            {league.seasons.map((season) => {
              const isSelected = activeSeason?.id === season.id;
              const isEditing = editingSeasonId === season.id;
              const stagesInSeason = league.stages.filter(
                (st) => st.seasonId === season.id
              ).length;

              return (
                <div
                  key={season.id}
                  data-testid={`season-row-${season.id}`}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-xs space-y-2",
                    isSelected
                      ? "border-primary/50 bg-card"
                      : "border-border bg-card"
                  )}
                >
                  {isEditing ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        value={seasonNameEdit}
                        onChange={(e) => setSeasonNameEdit(e.target.value)}
                        className="h-8 flex-1 min-w-[120px] text-xs"
                        data-testid={`edit-season-name-input-${season.id}`}
                      />
                      <label className="inline-flex items-center gap-1 text-xs">
                        <input
                          type="checkbox"
                          checked={seasonActiveEdit}
                          onChange={(e) =>
                            setSeasonActiveEdit(e.target.checked)
                          }
                          data-testid={`edit-season-active-checkbox-${season.id}`}
                        />
                        <span>{t("seasonIsActiveLabel")}</span>
                      </label>
                      <Button
                        type="button"
                        size="sm"
                        disabled={isSavingSeason}
                        onClick={() => void handleSaveSeason(season.id)}
                        data-testid={`save-season-btn-${season.id}`}
                        className="h-7 px-2.5 text-xs"
                      >
                        {t("saveSeasonCta")}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingSeasonId(null)}
                        className="h-7 px-2 text-xs"
                      >
                        {t("cancelCreate")}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-foreground">
                          {season.name}
                        </span>
                        {season.isActive ? (
                          <Badge variant="default" className="text-[10px]">
                            {t("activeSeasonBadge")}
                          </Badge>
                        ) : null}
                        <span className="text-muted-foreground">
                          · {season.categories.length} cat · {stagesInSeason}{" "}
                          stages
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        {!isSelected && onSelectSeason ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => onSelectSeason(season.id)}
                            className="h-7 px-2 text-[11px]"
                            data-testid={`select-season-btn-${season.id}`}
                          >
                            {t("selectSeasonCta")}
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => startEditSeason(season)}
                          className="h-7 px-2 text-[11px]"
                          data-testid={`edit-season-btn-${season.id}`}
                        >
                          <Pencil className="h-3 w-3 mr-1" />
                          {t("editSeasonCta")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setPendingDelete({
                              kind: "SEASON",
                              id: season.id,
                              label: season.name
                            })
                          }
                          className="h-7 px-2 text-[11px] text-muted-foreground hover:text-destructive"
                          data-testid={`delete-season-btn-${season.id}`}
                        >
                          <Trash2 className="h-3 w-3 mr-1" />
                          {t("deleteSeasonCta")}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {activeSeason ? (
            <form
              onSubmit={handleCreateCategory}
              className="space-y-3 rounded-lg border border-border bg-muted p-3"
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

          <div
            className="space-y-1.5"
            data-testid="categories-management-list"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {t("categoriesListTitle")} ({activeSeason?.categories.length ?? 0})
            </p>
            {activeSeason?.categories.map((cat) => {
              const isEditing = editingCatId === cat.id;
              return (
                <div
                  key={cat.id}
                  data-testid={`category-row-${cat.id}`}
                  className="rounded-lg border border-border/60 px-3 py-2 text-xs space-y-2"
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Input
                          value={catCodeEdit}
                          onChange={(e) => setCatCodeEdit(e.target.value)}
                          className="h-8 text-xs"
                          data-testid={`edit-category-code-input-${cat.id}`}
                        />
                        <Input
                          value={catNameEdit}
                          onChange={(e) => setCatNameEdit(e.target.value)}
                          className="h-8 text-xs"
                          data-testid={`edit-category-name-input-${cat.id}`}
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <select
                          value={catFormatEdit}
                          onChange={(e) =>
                            setCatFormatEdit(e.target.value as LeagueMatchFormat)
                          }
                          className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                        >
                          <option value="SINGLES">{t("formatSingles")}</option>
                          <option value="DOUBLES">{t("formatDoubles")}</option>
                        </select>
                        <label className="inline-flex items-center gap-1.5 text-xs">
                          <input
                            type="checkbox"
                            checked={catAwardsEdit}
                            onChange={(e) => setCatAwardsEdit(e.target.checked)}
                          />
                          <span>{t("awardsPrizesLabel")}</span>
                        </label>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            disabled={isSavingCat}
                            onClick={() => void handleSaveCategory(cat.id)}
                            className="h-7 px-2.5 text-xs"
                            data-testid={`save-category-btn-${cat.id}`}
                          >
                            {t("saveCategoryCta")}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingCatId(null)}
                            className="h-7 px-2 text-xs"
                          >
                            {t("cancelCreate")}
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-foreground">
                          {cat.name}
                        </span>
                        <span className="text-muted-foreground">
                          ({cat.code})
                        </span>
                        <Badge variant="outline">
                          {cat.matchFormat === "DOUBLES"
                            ? t("formatDoubles")
                            : t("formatSingles")}
                        </Badge>
                        {!cat.awardsYearEndPrizes ? (
                          <Badge variant="secondary">No Prizes</Badge>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => startEditCategory(cat)}
                          className="h-7 px-2 text-[11px]"
                          data-testid={`edit-category-btn-${cat.id}`}
                        >
                          <Pencil className="h-3 w-3 mr-1" />
                          {t("editCategoryCta")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setPendingDelete({
                              kind: "CATEGORY",
                              seasonId: activeSeason.id,
                              id: cat.id,
                              label: `${cat.name} (${cat.code})`
                            })
                          }
                          className="h-7 px-2 text-[11px] text-muted-foreground hover:text-destructive"
                          data-testid={`delete-category-btn-${cat.id}`}
                        >
                          <Trash2 className="h-3 w-3 mr-1" />
                          {t("deleteCategoryCta")}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CollapsibleOrganizerCard>

        {/* Stages Creation (150 coins) & Management List */}
        <CollapsibleOrganizerCard
          testId="organizer-card-stages"
          title={t("stagesTitle")}
          icon={<Calendar className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />}
          headerRight={
            <div className="flex items-center gap-1.5">
              <Badge variant="secondary">{league.stages.length}</Badge>
              <Badge variant="outline">
                {t("stageCostBadge", { cost: TOURNAMENT_CREATE_COIN_COST })}
              </Badge>
              <Badge
                variant="secondary"
                className="border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 text-[10px]"
              >
                {t("stageDiscountBadge")}
              </Badge>
            </div>
          }
          open={openCards.stages}
          onToggle={() => toggleCard("stages")}
        >

          <p className="text-xs text-muted-foreground">
            {t("stageCostNotice")}
          </p>

          {stageInsufficient ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              <span>{t("insufficientCoins")}</span>
              <Link
                href="/wallet"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" })
                )}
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
              <DateTimePickerInput
                required
                value={stageStartsAt}
                onChange={setStageStartsAt}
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

          {/* Tournament Stages List */}
          <div
            className="space-y-2 border-t border-border/60 pt-3"
            data-testid="stages-management-list"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {t("stagesListTitle", { count: seasonStages.length })}
            </p>
            {seasonStages.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t("stagesEmpty")}</p>
            ) : (
              seasonStages.map((st) => {
                const isEditing = editingStageId === st.id;
                return (
                  <div
                    key={st.id}
                    data-testid={`stage-row-${st.id}`}
                    className="rounded-lg border border-border bg-muted px-3 py-2.5 text-xs space-y-2"
                  >
                    {isEditing ? (
                      <div className="space-y-2">
                        <div className="grid gap-2 sm:grid-cols-[80px_1fr]">
                          <Input
                            type="number"
                            min={1}
                            value={stageNumEdit}
                            onChange={(e) => setStageNumEdit(e.target.value)}
                            className="h-8 text-xs"
                          />
                          <Input
                            value={stageNameEdit}
                            onChange={(e) => setStageNameEdit(e.target.value)}
                            className="h-8 text-xs"
                            data-testid={`edit-stage-name-input-${st.id}`}
                          />
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <Input
                            value={stageLocEdit}
                            onChange={(e) => setStageLocEdit(e.target.value)}
                            placeholder={t("stageLocationPlaceholder")}
                            className="h-8 text-xs"
                          />
                          <DateTimePickerInput
                            value={stageStartsEdit}
                            onChange={setStageStartsEdit}
                            className="text-xs"
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={stageModeEdit}
                              onChange={(e) =>
                                setStageModeEdit(
                                  e.target.value as TournamentMode
                                )
                              }
                              className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                            >
                              <option value="MANUAL_RESULTS">
                                {t("stageModeManual")}
                              </option>
                              <option value="MANAGED_BRACKET">
                                {t("stageModeManagedBracket")}
                              </option>
                            </select>
                            <select
                              value={stageStatusEdit}
                              onChange={(e) =>
                                setStageStatusEdit(
                                  e.target.value as TournamentStatus
                                )
                              }
                              className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                            >
                              <option value="DRAFT">
                                {tTournaments("statusLabels.DRAFT")}
                              </option>
                              <option value="IN_PROGRESS">
                                {tTournaments("statusLabels.IN_PROGRESS")}
                              </option>
                              <option value="COMPLETED">
                                {tTournaments("statusLabels.COMPLETED")}
                              </option>
                              <option value="CANCELLED">
                                {tTournaments("statusLabels.CANCELLED")}
                              </option>
                              <option value="ARCHIVED">
                                {tTournaments("statusLabels.ARCHIVED")}
                              </option>
                            </select>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              size="sm"
                              disabled={isSavingStage}
                              onClick={() => void handleSaveStage(st.id)}
                              className="h-7 px-2.5 text-xs"
                              data-testid={`save-stage-btn-${st.id}`}
                            >
                              {t("saveStageCta")}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditingStageId(null)}
                              className="h-7 px-2 text-xs"
                            >
                              {t("cancelCreate")}
                            </Button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-foreground">
                              {st.stageNumber ? `#${st.stageNumber} · ` : ""}
                              {st.name}
                            </span>
                            <Badge variant="outline" className="text-[10px]">
                              {st.mode === "MANAGED_BRACKET"
                                ? t("stageModeManagedBracket")
                                : t("stageModeManual")}
                            </Badge>
                            <Badge variant="secondary" className="text-[10px]">
                              {tTournaments(`statusLabels.${st.status}`)}
                            </Badge>
                          </div>
                          <p className="text-muted-foreground">
                            {dateFormatter.format(new Date(st.startsAt))}
                            {st.location ? ` · ${st.location}` : ""}
                          </p>
                          <TournamentManagers scope="tournament" resourceId={st.id} />
                        </div>

                        <div className="flex flex-wrap items-center gap-1">
                          {st.mode === "MANAGED_BRACKET" &&
                          onOpenStageBrackets ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => onOpenStageBrackets(st.id)}
                              className="h-7 px-2 text-[11px] gap-1"
                              data-testid={`open-stage-brackets-btn-${st.id}`}
                            >
                              <GitMerge className="h-3 w-3" />
                              <span>{t("manageBracketsCta")}</span>
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => startEditStage(st)}
                            className="h-7 px-2 text-[11px]"
                            data-testid={`edit-stage-btn-${st.id}`}
                          >
                            <Pencil className="h-3 w-3 mr-1" />
                            {t("editStageCta")}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setPendingDelete({
                                kind: "STAGE",
                                id: st.id,
                                label: st.name
                              })
                            }
                            className="h-7 px-2 text-[11px] text-muted-foreground hover:text-destructive"
                            data-testid={`delete-stage-btn-${st.id}`}
                          >
                            <Trash2 className="h-3 w-3 mr-1" />
                            {t("deleteStageCta")}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </CollapsibleOrganizerCard>
      </div>

      {/* Manual Stage Result Entry (positioned after Seasons & Categories and Tournament Stages) */}
      {resultsEditor
        ? resultsEditor({
            open: openCards.results,
            onToggle: () => toggleCard("results")
          })
        : null}

      {/* Player Roster & Deduplication */}
      <CollapsibleOrganizerCard
        testId="organizer-merge-card"
        title={t("rosterTitle")}
        subtitle={t("rosterSubtitle")}
        icon={<Users className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />}
        headerRight={
          <Badge variant="secondary">
            {t("rosterSearchCount", {
              shown: filteredPlayers.length,
              total: players.length
            })}
          </Badge>
        }
        open={openCards.roster}
        onToggle={() => toggleCard("roster")}
      >

        <form
          onSubmit={handleCreatePlayer}
          className="space-y-2.5 rounded-xl border border-border bg-muted p-3.5"
          data-testid="add-roster-player-form"
        >
          <div className="grid gap-2 sm:grid-cols-3">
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
          </div>

          <div className="grid gap-2 sm:grid-cols-[1fr_0.8fr_1fr_auto] sm:items-end">
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-muted-foreground">
                {t("playerBirthDateLabel")}
              </span>
              <DateTimePickerInput
                showTime={false}
                value={newPlayerBirthDate}
                onChange={setNewPlayerBirthDate}
                max={new Date().toISOString().slice(0, 10)}
                captionLayout="dropdown"
                startMonth={new Date(1920, 0)}
                endMonth={new Date()}
                testId="roster-new-player-birthdate-input"
              />
            </div>
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-muted-foreground">
                {t("playerGenderLabel")}
              </span>
              <select
                value={newPlayerGender}
                onChange={(e) =>
                  setNewPlayerGender(e.target.value as "" | LeaguePlayerGender)
                }
                className="flex h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                data-testid="roster-new-player-gender-select"
              >
                <option value="">{t("playerGenderNone")}</option>
                <option value="M">{t("playerGenderM")}</option>
                <option value="F">{t("playerGenderF")}</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-muted-foreground">
                {t("playerRatingLabel")}
              </span>
              <Input
                type="number"
                min={0}
                max={9999}
                value={newPlayerRating}
                onChange={(e) => setNewPlayerRating(e.target.value)}
                placeholder={t("playerRatingPlaceholder")}
                data-testid="roster-new-player-rating-input"
              />
            </label>
            <Button
              type="submit"
              size="sm"
              disabled={isCreatingPlayer || !newPlayerName.trim()}
              className="h-10 gap-1.5"
              data-testid="roster-add-player-btn"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>
                {isCreatingPlayer ? t("creatingPlayer") : t("createPlayerSubmit")}
              </span>
            </Button>
          </div>
        </form>

        {/* Search Player Roster */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={rosterSearch}
            onChange={(e) => setRosterSearch(e.target.value)}
            placeholder={t("rosterSearchPlaceholder")}
            className="pl-9"
            data-testid="roster-search-input"
          />
        </div>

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
          {filteredPlayers.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              {t("rosterEmptyFiltered")}
            </p>
          ) : (
            filteredPlayers.map((player) => {
              const isBusy = busyPlayerId === player.id;
              const isEditing = editingPlayerId === player.id;
              const isLinkedToUser =
                Boolean(player.userId) || player.linkStatus === "ACCEPTED";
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
                  className="flex flex-col gap-2.5 rounded-lg border border-border bg-card px-3.5 py-2.5"
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="grid gap-2 sm:grid-cols-3">
                        <Input
                          value={playerNameEdit}
                          onChange={(e) => setPlayerNameEdit(e.target.value)}
                          placeholder={t("playerNameLabel")}
                          className="h-8 text-xs"
                          data-testid={`roster-edit-name-input-${player.id}`}
                        />
                        <Input
                          value={playerClubEdit}
                          onChange={(e) => setPlayerClubEdit(e.target.value)}
                          placeholder={t("playerClubLabel")}
                          className="h-8 text-xs"
                          data-testid={`roster-edit-club-input-${player.id}`}
                        />
                        <Input
                          value={playerAffilEdit}
                          onChange={(e) => setPlayerAffilEdit(e.target.value)}
                          placeholder={t("playerAffiliationLabel")}
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="grid gap-2 sm:grid-cols-[1fr_0.8fr_1fr_auto] sm:items-center">
                        <DateTimePickerInput
                          showTime={false}
                          value={playerBirthDateEdit}
                          onChange={setPlayerBirthDateEdit}
                          max={new Date().toISOString().slice(0, 10)}
                          captionLayout="dropdown"
                          startMonth={new Date(1920, 0)}
                          endMonth={new Date()}
                          buttonClassName="h-8 text-xs px-2.5"
                          testId={`roster-edit-birthdate-input-${player.id}`}
                        />
                        <select
                          aria-label={t("playerGenderLabel")}
                          value={playerGenderEdit}
                          onChange={(e) =>
                            setPlayerGenderEdit(
                              e.target.value as "" | LeaguePlayerGender
                            )
                          }
                          className="flex h-8 w-full rounded-lg border border-input bg-background px-2 text-xs"
                          data-testid={`roster-edit-gender-select-${player.id}`}
                        >
                          <option value="">{t("playerGenderNone")}</option>
                          <option value="M">{t("playerGenderM")}</option>
                          <option value="F">{t("playerGenderF")}</option>
                        </select>
                        <Input
                          type="number"
                          min={0}
                          max={9999}
                          aria-label={t("playerRatingLabel")}
                          value={playerRatingEdit}
                          onChange={(e) => setPlayerRatingEdit(e.target.value)}
                          placeholder={t("playerRatingPlaceholder")}
                          className="h-8 text-xs"
                          data-testid={`roster-edit-rating-input-${player.id}`}
                        />
                        <div className="flex items-center gap-1 justify-end">
                          <Button
                            type="button"
                            size="sm"
                            disabled={isSavingPlayer}
                            onClick={() => void handleSavePlayer(player.id)}
                            className="h-8 px-2.5 text-xs"
                            data-testid={`roster-save-btn-${player.id}`}
                          >
                            {t("savePlayerCta")}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingPlayerId(null)}
                            className="h-8 px-2 text-xs"
                          >
                            {t("cancelCreate")}
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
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
                          {player.gender ? (
                            <Badge
                              variant="outline"
                              className="text-[10px] font-semibold"
                            >
                              {player.gender}
                            </Badge>
                          ) : null}
                          {player.rating !== null &&
                          player.rating !== undefined ? (
                            <Badge
                              variant="outline"
                              className="border-amber-500/40 bg-amber-500/10 text-[10px] font-semibold text-amber-300 tabular-nums"
                            >
                              {t("playerRatingBadge", { rating: player.rating })}
                            </Badge>
                          ) : null}
                          {player.birthDate ? (
                            <span className="text-[11px] text-muted-foreground tabular-nums">
                              {formatLocaleDate(
                                `${player.birthDate}T12:00:00`,
                                locale
                              )}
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
                              {isBusy
                                ? t("unlinkingProfile")
                                : t("unlinkProfile")}
                            </span>
                          </Button>
                        ) : null}

                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={isBusy}
                          onClick={() => startEditPlayer(player)}
                          className="h-8 px-2 text-xs"
                          data-testid={`roster-edit-btn-${player.id}`}
                        >
                          <Pencil className="h-3.5 w-3.5 mr-1" />
                          <span>{t("editPlayerCta")}</span>
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={isBusy || isLinkedToUser}
                          title={
                            isLinkedToUser
                              ? t("linkedPlayerDeleteTooltip")
                              : t("deletePlayerCta")
                          }
                          onClick={() =>
                            setPendingDelete({
                              kind: "PLAYER",
                              id: player.id,
                              label: player.displayName
                            })
                          }
                          className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive"
                          data-testid={`roster-delete-btn-${player.id}`}
                        >
                          <Trash2 className="h-3.5 w-3.5 mr-1" />
                          <span>{t("deletePlayerCta")}</span>
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="grid gap-4 rounded-xl border border-border bg-muted p-4">
          <div className="flex items-center gap-2">
            <GitMerge className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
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
              className="space-y-3 rounded-lg border border-primary/30 bg-card p-3 text-xs"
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
      </CollapsibleOrganizerCard>
    </div>
  );
}
