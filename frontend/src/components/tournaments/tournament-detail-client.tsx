"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Coins,
  GitMerge,
  LayoutGrid,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Trophy,
  Users,
  X
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { ConfirmDeleteModal } from "@/components/shared/confirm-delete-modal";
import { TournamentManagers } from "./tournament-managers";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DateTimePickerInput } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import type {
  LeagueMatchFormat,
  LeagueVisibility,
  TournamentMatchView,
  TournamentParticipantView
} from "@/components/leagues/league-types";
import { TournamentBracketTree } from "@/components/leagues/tournament-bracket-tree";
import { TournamentCompetitorsView } from "@/components/leagues/tournament-competitors-view";
import { TournamentGroupsView } from "@/components/leagues/tournament-groups-view";
import { TournamentMatchScoreModal } from "@/components/leagues/tournament-match-score-modal";
import { dispatchWalletUpdated } from "@/components/wallet/wallet-balance-badge";
import { getApiBaseUrl } from "@/lib/api/config";
import { formatLocaleDate } from "@/lib/date-format";
import { cn } from "@/lib/utils";
import { CompetitorEditModal } from "./competitor-edit-modal";
import { StandaloneSetupWizard } from "./standalone-setup-wizard";
import { TournamentImageUpload } from "./tournament-image-upload";
import { TournamentStandingsView } from "./tournament-standings-view";
import {
  STANDALONE_TOURNAMENT_CATEGORY_WINDOW_DAYS,
  STANDALONE_TOURNAMENT_EXTRA_CATEGORY_COIN_COST,
  STANDALONE_TOURNAMENT_INCLUDED_CATEGORIES,
  type StandaloneBracketResponseView,
  type StandaloneCategorySummaryView,
  type StandaloneTournamentDetailView
} from "./tournament-types";

type TournamentDetailClientProps = {
  initialTournament: StandaloneTournamentDetailView;
};

type PendingDeleteTarget =
  | { type: "TOURNAMENT"; id: string; name: string }
  | { type: "CATEGORY"; id: string; name: string }
  | null;

function toLocalDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

function sortCategoriesByCode<T extends { code: string; id: string }>(categories: T[]): T[] {
  return [...categories].sort((a, b) =>
    a.code.localeCompare(b.code, "en", { sensitivity: "base" }) || a.id.localeCompare(b.id)
  );
}

export function TournamentDetailClient({
  initialTournament
}: TournamentDetailClientProps) {
  const t = useTranslations("tournaments");
  const tUmpire = useTranslations("matchUmpire");
  const tBracket = useTranslations("leagues.bracket");
  const locale = useLocale();
  const router = useRouter();
  const getToken = useOptionalAuthToken();

  const [tournament, setTournament] =
    useState<StandaloneTournamentDetailView>(initialTournament);
  const categoriesRef = useRef(tournament.categories);
  categoriesRef.current = tournament.categories;
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    sortCategoriesByCode(initialTournament.categories)[0]?.id ?? ""
  );
  const [categoryUrlReady, setCategoryUrlReady] = useState(false);

  useEffect(() => {
    const readCategory = () => {
      const requested = new URL(window.location.href).searchParams.get("category");
      const categories = sortCategoriesByCode(categoriesRef.current);
      setSelectedCategoryId(categories.find((category) => category.id === requested)?.id ?? categories[0]?.id ?? "");
      setCategoryUrlReady(true);
    };
    readCategory();
    window.addEventListener("popstate", readCategory);
    return () => window.removeEventListener("popstate", readCategory);
  }, [tournament.id]);

  useEffect(() => {
    if (!categoryUrlReady) return;
    const url = new URL(window.location.href);
    if (selectedCategoryId) url.searchParams.set("category", selectedCategoryId);
    else url.searchParams.delete("category");
    window.history.replaceState(window.history.state, "", url);
  }, [categoryUrlReady, selectedCategoryId]);
  const [bracket, setBracket] = useState<StandaloneBracketResponseView | null>(
    null
  );
  const [isLoadingBracket, setIsLoadingBracket] = useState(false);
  const [showWizardOverride, setShowWizardOverride] = useState(false);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [athleteSearch, setAthleteSearch] = useState("");
  const [activeViewTab, setActiveViewTab] = useState<
    "standings" | "groups" | "knockout" | "competitors"
  >("groups");
  const prevSyncedEntryIdRef = useRef<string | null>(null);
  const prevHadDrawRef = useRef<boolean>(false);
  const prevHasFinalStandingsRef = useRef<boolean>(false);

  // Tournament Edit State
  const [isEditingTournament, setIsEditingTournament] = useState(false);
  const [editName, setEditName] = useState(initialTournament.name);
  const [editLocation, setEditLocation] = useState(
    initialTournament.location ?? ""
  );
  const [editDescription, setEditDescription] = useState(
    initialTournament.description ?? ""
  );
  const [editVisibility, setEditVisibility] = useState<LeagueVisibility>(
    initialTournament.visibility
  );
  const [editStartsAt, setEditStartsAt] = useState(() =>
    toLocalDateTimeInput(initialTournament.startsAt)
  );
  const [editEndsAt, setEditEndsAt] = useState(() =>
    toLocalDateTimeInput(initialTournament.endsAt)
  );
  const [editImageUrl, setEditImageUrl] = useState<string | null>(
    initialTournament.imageUrl ?? null
  );
  const [editTournamentError, setEditTournamentError] = useState<string | null>(
    null
  );
  const [isSavingTournament, setIsSavingTournament] = useState(false);
  const [isArchivingTournament, setIsArchivingTournament] = useState(false);

  // Competitor Edit Modal State
  const [editingParticipant, setEditingParticipant] =
    useState<TournamentParticipantView | null>(null);

  // Category CRUD State
  const [newCatName, setNewCatName] = useState("");
  const [newCatCode, setNewCatCode] = useState("");
  const [newCatFormat, setNewCatFormat] =
    useState<LeagueMatchFormat>("SINGLES");
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [isCategoriesOpen, setIsCategoriesOpen] = useState(false);

  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState("");
  const [editCatCode, setEditCatCode] = useState("");
  const [editCatFormat, setEditCatFormat] =
    useState<LeagueMatchFormat>("SINGLES");
  const [isSavingCat, setIsSavingCat] = useState(false);

  // Delete confirmation modal
  const [pendingDelete, setPendingDelete] =
    useState<PendingDeleteTarget>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const refreshTournamentDetail = useCallback(async () => {
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/tournaments/${encodeURIComponent(tournament.id)}`,
        {
          headers: {
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          cache: "no-store"
        }
      );
      if (res.ok) {
        const next = (await res.json()) as StandaloneTournamentDetailView;
        setTournament(next);
        setSelectedCategoryId((prev) =>
          next.categories.length > 0 && !next.categories.some((c) => c.id === prev)
            ? sortCategoriesByCode(next.categories)[0]!.id
            : prev
        );
      }
    } catch {
      // ignore initial hydration error
    }
  }, [getToken, locale, tournament.id]);

  useEffect(() => {
    void refreshTournamentDetail();
  }, [refreshTournamentDetail]);

  const loadBracket = useCallback(async () => {
    if (!selectedCategoryId) {
      setBracket(null);
      return;
    }
    setIsLoadingBracket(true);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/tournaments/${encodeURIComponent(tournament.id)}/categories/${encodeURIComponent(selectedCategoryId)}/bracket`,
        {
          headers: {
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          cache: "no-store"
        }
      );
      if (res.ok) {
        setBracket((await res.json()) as StandaloneBracketResponseView);
      }
    } finally {
      setIsLoadingBracket(false);
    }
  }, [getToken, locale, selectedCategoryId, tournament.id]);

  useEffect(() => {
    void loadBracket();
  }, [loadBracket]);

  const hasFinalStandings = Boolean(
    bracket &&
      bracket.placementPreview.length > 0 &&
      bracket.config.publishedAt
  );

  useEffect(() => {
    if (!bracket) return;
    const entryId = bracket.config.entryId;
    const hasGroups = bracket.groups.length > 0;
    const hasKnockout =
      bracket.knockoutMatches.length > 0 || bracket.thirdPlaceMatch !== null;
    const hasBracketDraw = hasGroups || hasKnockout;

    if (
      prevSyncedEntryIdRef.current !== entryId ||
      (!prevHadDrawRef.current && hasBracketDraw) ||
      (!prevHasFinalStandingsRef.current && hasFinalStandings)
    ) {
      setActiveViewTab(
        hasFinalStandings
          ? "standings"
          : hasGroups
            ? "groups"
            : hasKnockout
              ? "knockout"
              : "competitors"
      );
    }
    prevSyncedEntryIdRef.current = entryId;
    prevHadDrawRef.current = hasBracketDraw;
    prevHasFinalStandingsRef.current = hasFinalStandings;
  }, [bracket, hasFinalStandings]);

  const isTournamentClosed =
    tournament.status === "COMPLETED" ||
    tournament.status === "CANCELLED" ||
    tournament.status === "ARCHIVED";
  const hasFinishedCategory = tournament.categories.some(
    (c) => c.engineStatus === "COMPLETED" || c.publishedAt !== null
  );
  const canEditDates = !isTournamentClosed && !hasFinishedCategory;

  const handleArchiveTournament = async () => {
    setIsArchivingTournament(true);
    setActionError(null);
    try {
      const token = await getToken();
      const nextStatus =
        tournament.status === "ARCHIVED" ? "IN_PROGRESS" : "ARCHIVED";
      const res = await fetch(
        `${getApiBaseUrl()}/tournaments/${encodeURIComponent(tournament.id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ status: nextStatus })
        }
      );
      if (res.ok) {
        const updated = (await res.json()) as StandaloneTournamentDetailView;
        setTournament(updated);
      }
    } finally {
      setIsArchivingTournament(false);
    }
  };

  const sortedCategories = sortCategoriesByCode(tournament.categories);

  const openEditTournament = () => {
    setEditName(tournament.name);
    setEditLocation(tournament.location ?? "");
    setEditDescription(tournament.description ?? "");
    setEditVisibility(tournament.visibility);
    setEditStartsAt(toLocalDateTimeInput(tournament.startsAt));
    setEditEndsAt(toLocalDateTimeInput(tournament.endsAt));
    setEditImageUrl(tournament.imageUrl ?? null);
    setEditTournamentError(null);
    setIsEditingTournament((prev) => !prev);
  };

  const formatTournamentDateRange = (
    startIso: string,
    endIso: string | null | undefined
  ) => {
    const startLabel = formatLocaleDate(startIso, locale);
    if (!endIso) return startLabel;
    const endLabel = formatLocaleDate(endIso, locale);
    if (endLabel === startLabel) return startLabel;
    return `${startLabel} – ${endLabel}`;
  };

  const handleSaveTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    setEditTournamentError(null);
    if (
      canEditDates &&
      editStartsAt &&
      editEndsAt &&
      new Date(editEndsAt).getTime() < new Date(editStartsAt).getTime()
    ) {
      setEditTournamentError(t("endsAtBeforeStartsAtError"));
      return;
    }
    setIsSavingTournament(true);
    setActionError(null);
    try {
      const token = await getToken();
      const payload: Record<string, unknown> = {
        name: editName.trim(),
        location: editLocation.trim() || null,
        description: editDescription.trim() || null,
        visibility: editVisibility,
        imageUrl: editImageUrl
      };
      if (canEditDates && editStartsAt) {
        payload.startsAt = new Date(editStartsAt).toISOString();
        payload.endsAt = editEndsAt ? new Date(editEndsAt).toISOString() : null;
      }
      const res = await fetch(
        `${getApiBaseUrl()}/tournaments/${encodeURIComponent(tournament.id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify(payload)
        }
      );
      if (res.ok) {
        const updated = (await res.json()) as StandaloneTournamentDetailView;
        setTournament(updated);
        setIsEditingTournament(false);
      } else {
        const err = (await res.json().catch(() => null)) as {
          error?: { code?: string; details?: { message?: string } };
        } | null;
        setEditTournamentError(
          err?.error?.details?.message ??
            err?.error?.code ??
            t("editTournamentCta")
        );
      }
    } finally {
      setIsSavingTournament(false);
    }
  };
  const isCategoryWindowExpired =
    Date.now() >
    new Date(tournament.startsAt).getTime() +
      STANDALONE_TOURNAMENT_CATEGORY_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const canAddCategory = !isTournamentClosed && !isCategoryWindowExpired;
  const includedCategoriesUsed = Math.min(
    tournament.categories.length,
    STANDALONE_TOURNAMENT_INCLUDED_CATEGORIES
  );
  const nextCategoryIsPaid =
    tournament.categories.length >= STANDALONE_TOURNAMENT_INCLUDED_CATEGORIES;

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim() || !newCatCode.trim() || !canAddCategory) return;
    setIsAddingCategory(true);
    setActionError(null);
    const wasPaidExtra = nextCategoryIsPaid;
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/tournaments/${encodeURIComponent(tournament.id)}/categories`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            name: newCatName.trim(),
            code: newCatCode.trim().toUpperCase(),
            matchFormat: newCatFormat,
            idempotencyKey: crypto.randomUUID()
          })
        }
      );
      if (res.ok) {
        const created = (await res.json()) as StandaloneCategorySummaryView;
        setTournament((prev) => ({
          ...prev,
          categoriesCount: prev.categories.length + 1,
          categories: [...prev.categories, created]
        }));
        setSelectedCategoryId(created.id);
        setShowWizardOverride(false);
        setNewCatName("");
        setNewCatCode("");
        if (wasPaidExtra) {
          const walletRes = await fetch(`${getApiBaseUrl()}/wallet/balance`, {
            headers: token ? { Authorization: `Bearer ${token}` } : undefined
          }).catch(() => null);
          if (walletRes?.ok) {
            const walletData = (await walletRes.json().catch(() => null)) as {
              balance?: number;
            } | null;
            if (typeof walletData?.balance === "number") {
              dispatchWalletUpdated(walletData.balance);
            }
          }
        }
        void refreshTournamentDetail();
      } else {
        const err = (await res.json().catch(() => null)) as {
          error?: { code?: string; details?: { message?: string } };
        } | null;
        if (res.status === 409 || err?.error?.code === "INSUFFICIENT_BALANCE") {
          setActionError(
            t("extraCategoryInsufficientCoins", {
              cost: STANDALONE_TOURNAMENT_EXTRA_CATEGORY_COIN_COST
            })
          );
        } else {
          setActionError(
            err?.error?.details?.message ??
              err?.error?.code ??
              t("addCategoryFailed")
          );
        }
      }
    } finally {
      setIsAddingCategory(false);
    }
  };

  const startEditCategory = (cat: StandaloneCategorySummaryView) => {
    setEditingCatId(cat.id);
    setEditCatName(cat.name);
    setEditCatCode(cat.code);
    setEditCatFormat(cat.matchFormat);
  };

  const handleSaveCategory = async (catId: string) => {
    if (!editCatName.trim() || !editCatCode.trim()) return;
    setIsSavingCat(true);
    setActionError(null);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/tournaments/${encodeURIComponent(tournament.id)}/categories/${encodeURIComponent(catId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            name: editCatName.trim(),
            code: editCatCode.trim().toUpperCase(),
            matchFormat: editCatFormat
          })
        }
      );
      if (res.ok) {
        const updatedCat = (await res.json()) as StandaloneCategorySummaryView;
        setTournament((prev) => ({
          ...prev,
          categories: prev.categories.map((c) =>
            c.id === catId ? updatedCat : c
          )
        }));
        setEditingCatId(null);
        if (selectedCategoryId === catId) {
          void loadBracket();
        }
      }
    } finally {
      setIsSavingCat(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    setActionError(null);
    try {
      const token = await getToken();
      if (pendingDelete.type === "TOURNAMENT") {
        const res = await fetch(
          `${getApiBaseUrl()}/tournaments/${encodeURIComponent(pendingDelete.id)}`,
          {
            method: "DELETE",
            headers: {
              "x-locale": locale,
              ...(token ? { Authorization: `Bearer ${token}` } : {})
            }
          }
        );
        if (res.ok) {
          setPendingDelete(null);
          router.push("/tournaments");
        }
      } else {
        const deletedId = pendingDelete.id;
        const res = await fetch(
          `${getApiBaseUrl()}/tournaments/${encodeURIComponent(tournament.id)}/categories/${encodeURIComponent(deletedId)}`,
          {
            method: "DELETE",
            headers: {
              "x-locale": locale,
              ...(token ? { Authorization: `Bearer ${token}` } : {})
            }
          }
        );
        if (!res.ok) {
          const err = (await res.json().catch(() => null)) as {
            error?: { details?: { message?: string }; code?: string };
          } | null;
          setActionError(
            err?.error?.details?.message ??
              err?.error?.code ??
              t("cannotDeleteLastCategory")
          );
          setPendingDelete(null);
          return;
        }
        const remaining = tournament.categories.filter((c) => c.id !== deletedId);
        setTournament((prev) => {
          const nextCategories = prev.categories.filter((c) => c.id !== deletedId);
          return {
            ...prev,
            categoriesCount: nextCategories.length,
            categories: nextCategories
          };
        });
        if (selectedCategoryId === deletedId) {
          setSelectedCategoryId(sortCategoriesByCode(remaining)[0]?.id ?? "");
        }
        setPendingDelete(null);
        void refreshTournamentDetail();
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const bracketRoot = selectedCategoryId
    ? `${getApiBaseUrl()}/tournaments/${encodeURIComponent(tournament.id)}/categories/${encodeURIComponent(selectedCategoryId)}/bracket`
    : "";

  const handleAdvanceKnockout = async () => {
    if (!bracketRoot) return;
    setIsAdvancing(true);
    try {
      const token = await getToken();
      const res = await fetch(`${bracketRoot}/advance-knockout`, {
        method: "POST",
        headers: {
          "x-locale": locale,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        setBracket((await res.json()) as StandaloneBracketResponseView);
        setActiveViewTab("knockout");
      }
    } finally {
      setIsAdvancing(false);
    }
  };

  const handleCompleteBracket = async () => {
    if (!bracketRoot) return;
    setIsCompleting(true);
    try {
      const token = await getToken();
      const res = await fetch(`${bracketRoot}/complete`, {
        method: "POST",
        headers: {
          "x-locale": locale,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
      if (res.ok) {
        setBracket((await res.json()) as StandaloneBracketResponseView);
        void refreshTournamentDetail();
      }
    } finally {
      setIsCompleting(false);
    }
  };

  const selectedMatch: TournamentMatchView | null = (() => {
    if (!bracket || !selectedMatchId) return null;
    for (const g of bracket.groups) {
      const found = g.matches.find((m) => m.id === selectedMatchId);
      if (found) return found;
    }
    const koFound = bracket.knockoutMatches.find(
      (m) => m.id === selectedMatchId
    );
    if (koFound) return koFound;
    if (bracket.thirdPlaceMatch?.id === selectedMatchId) {
      return bracket.thirdPlaceMatch;
    }
    return null;
  })();

  const hasDraw =
    bracket !== null &&
    (bracket.groups.length > 0 || bracket.knockoutMatches.length > 0);
  const showWizard = Boolean(bracket?.canManage && (!hasDraw || showWizardOverride));

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/tournaments"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "gap-1.5 pl-1 text-muted-foreground hover:text-foreground"
          )}
          data-testid="back-to-tournaments-link"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("backToTournaments")}
        </Link>
      </div>

      {/* Tournament Hero & Edit/Delete */}
      <Card className="border-border bg-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            {tournament.imageUrl ? (
              <img
                src={tournament.imageUrl}
                alt={tournament.name}
                className="h-16 w-16 shrink-0 rounded-2xl border border-border object-cover sm:h-20 sm:w-20"
              />
            ) : null}
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="gap-1">
                  <GitMerge className="h-3 w-3 text-brand-lime [.light_&]:text-brand-lime-ink" />
                  {t(`statusLabels.${tournament.status}`)}
                </Badge>
                <Badge variant="secondary">
                  {tournament.visibility === "PUBLIC"
                    ? t("visibilityPublic")
                    : t("visibilityPrivate")}
                </Badge>
                {bracket?.config.publishedAt ? (
                  <Badge
                    className="bg-emerald-500/15 text-emerald-400"
                    data-testid="standalone-completed-badge"
                  >
                    {t("completedBadge")}
                  </Badge>
                ) : null}
              </div>
              <h1
                className="font-bold text-2xl text-foreground sm:text-3xl"
                data-testid="tournament-detail-title"
              >
                {tournament.name}
              </h1>
              {tournament.description ? (
                <p className="max-w-2xl text-muted-foreground text-sm">
                  {tournament.description}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-4 text-muted-foreground text-xs">
                {tournament.location ? (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {tournament.location}
                  </span>
                ) : null}
                <span className="flex items-center gap-1 tabular-nums">
                  <Calendar className="h-3.5 w-3.5" />
                  {formatTournamentDateRange(
                    tournament.startsAt,
                    tournament.endsAt
                  )}
                </span>
              </div>
            </div>
          </div>

          {tournament.canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={openEditTournament}
                className="gap-1.5"
                data-testid="edit-tournament-toggle-btn"
              >
                <Pencil className="h-3.5 w-3.5" />
                {t("editTournamentCta")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isArchivingTournament}
                onClick={() => void handleArchiveTournament()}
                className="gap-1.5"
                data-testid="archive-tournament-btn"
              >
                {tournament.status === "ARCHIVED" ? (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t("unarchiveTournamentCta")}
                  </>
                ) : (
                  <>
                    <Archive className="h-3.5 w-3.5" />
                    {t("archiveTournamentCta")}
                  </>
                )}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={hasFinishedCategory}
                title={
                  hasFinishedCategory
                    ? t("cannotDeleteCompletedTournamentHint")
                    : undefined
                }
                onClick={() =>
                  setPendingDelete({
                    type: "TOURNAMENT",
                    id: tournament.id,
                    name: tournament.name
                  })
                }
                className="gap-1.5"
                data-testid="delete-tournament-btn"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t("deleteTournamentCta")}
              </Button>
            </div>
          ) : null}
        </div>

        <Link href={`/tournaments/umpire-assignments?tournamentId=${encodeURIComponent(tournament.id)}`}
          className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
          {tUmpire("assignments")}
        </Link>
        {isEditingTournament ? (
          <form
            onSubmit={handleSaveTournament}
            className="mt-5 grid gap-3 border-t border-border/60 pt-4 sm:grid-cols-2"
          >
            <Input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder={t("namePlaceholder")}
              required
              data-testid="edit-tournament-name-input"
            />
            <Input
              value={editLocation}
              onChange={(e) => setEditLocation(e.target.value)}
              placeholder={t("locationPlaceholder")}
              data-testid="edit-tournament-location-input"
            />
            <Input
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              placeholder={t("descriptionPlaceholder")}
              data-testid="edit-tournament-description-input"
            />
            <select
              value={editVisibility}
              onChange={(e) =>
                setEditVisibility(e.target.value as LeagueVisibility)
              }
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
              data-testid="edit-tournament-visibility-select"
            >
              <option value="PUBLIC">{t("visibilityPublic")}</option>
              <option value="PRIVATE">{t("visibilityPrivate")}</option>
            </select>
            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("startsAtLabel")}
              </span>
              <DateTimePickerInput
                required
                disabled={!canEditDates}
                value={editStartsAt}
                onChange={setEditStartsAt}
                testId="edit-tournament-starts-input"
              />
            </div>
            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("endsAtLabel")}
              </span>
              <DateTimePickerInput
                disabled={!canEditDates}
                value={editEndsAt}
                onChange={setEditEndsAt}
                defaultDate={editStartsAt}
                testId="edit-tournament-ends-input"
              />
            </div>
            {!canEditDates ? (
              <p className="text-xs text-amber-300/90 sm:col-span-2">
                {t("datesLockedHint")}
              </p>
            ) : null}
            <div className="sm:col-span-2">
              <TournamentImageUpload
                label={t("imageLabel")}
                hint={t("imageHint")}
                value={editImageUrl}
                onChange={setEditImageUrl}
                testId="edit-tournament-image-input"
              />
            </div>
            {editTournamentError ? (
              <p className="text-xs text-destructive sm:col-span-2">
                {editTournamentError}
              </p>
            ) : null}
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setIsEditingTournament(false)}
              >
                {t("cancelCreate")}
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSavingTournament}
                data-testid="edit-tournament-save-btn"
              >
                {t("saveTournamentCta")}
              </Button>
            </div>
          </form>
        ) : null}
      </Card>

      {/* Category Select, Athlete Search & Category CRUD */}
      <Card
        className="space-y-4 border-border bg-card p-5"
        data-testid="tournament-categories-panel"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="grid flex-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("selectCategoryLabel")}
              </span>
              <select
                value={selectedCategoryId}
                onChange={(e) => {
                  setSelectedCategoryId(e.target.value);
                  setShowWizardOverride(false);
                }}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                data-testid="tournament-category-select"
              >
                {sortedCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} ({cat.code})
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {tBracket("searchAthleteLabel")}
              </span>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={athleteSearch}
                  onChange={(e) => setAthleteSearch(e.target.value)}
                  placeholder={tBracket("searchAthletePlaceholder")}
                  className="h-10 pl-9 pr-8"
                  data-testid="tournament-athlete-search-input"
                />
                {athleteSearch ? (
                  <button
                    type="button"
                    aria-label={tBracket("clearSearchAria")}
                    onClick={() => setAthleteSearch("")}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            </label>
          </div>

          {bracket?.canManage && hasDraw ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setShowWizardOverride((prev) => !prev)}
              className="gap-1.5"
              data-testid="reconfigure-standalone-bracket-btn"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {showWizardOverride ? tBracket("cancel") : tBracket("reconfigureCta")}
            </Button>
          ) : null}
        </div>

        {tournament.canManage ? (
          <div className="border-t border-border/60 pt-4">
            <button
              type="button"
              onClick={() => setIsCategoriesOpen((prev) => !prev)}
              aria-expanded={isCategoriesOpen}
              className="flex w-full items-center justify-between gap-2 rounded-lg px-1 py-1.5 text-left transition-colors hover:bg-muted/30"
              data-testid="toggle-categories-management-btn"
            >
              <span className="flex items-center gap-2">
                {isCategoriesOpen ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
                <h2 className="font-semibold text-foreground text-sm">
                  {t("manageCategoriesTitle")}
                </h2>
              </span>
              <Badge variant="secondary" className="text-[11px]">
                {tournament.categories.length}
              </Badge>
            </button>

            {isCategoriesOpen ? (
              <div className="mt-3 space-y-3">
                <div
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted px-3 py-2 text-xs"
                  data-testid="categories-quota-banner"
                >
                  <span className="text-muted-foreground">
                    {t("categoriesIncludedHint", {
                      limit: STANDALONE_TOURNAMENT_INCLUDED_CATEGORIES,
                      cost: STANDALONE_TOURNAMENT_EXTRA_CATEGORY_COIN_COST
                    })}
                  </span>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">
                      {t("categoriesIncludedCount", {
                        used: includedCategoriesUsed,
                        limit: STANDALONE_TOURNAMENT_INCLUDED_CATEGORIES
                      })}
                    </Badge>
                    {nextCategoryIsPaid && canAddCategory ? (
                      <Badge
                        variant="secondary"
                        className="gap-1 border border-amber-500/40 bg-amber-500/15 text-amber-300"
                        data-testid="extra-category-cost-badge"
                      >
                        <Coins className="h-3 w-3" />
                        <span>
                          {t("extraCategoryCostBadge", {
                            cost: STANDALONE_TOURNAMENT_EXTRA_CATEGORY_COIN_COST
                          })}
                        </span>
                      </Badge>
                    ) : null}
                  </div>
                </div>

                {!canAddCategory ? (
                  <p
                    className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-amber-200 text-xs"
                    data-testid="categories-locked-notice"
                  >
                    {isTournamentClosed
                      ? t("categoriesClosedNotice")
                      : t("categoriesWindowExpiredNotice")}
                  </p>
                ) : null}

            <form
              onSubmit={handleAddCategory}
              className="grid gap-2 sm:grid-cols-12"
            >
              <Input
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder={t("categoryNamePlaceholder")}
                disabled={!canAddCategory}
                className="sm:col-span-5"
                data-testid="new-category-name-input"
              />
              <Input
                value={newCatCode}
                onChange={(e) => setNewCatCode(e.target.value)}
                placeholder={t("categoryCodePlaceholder")}
                disabled={!canAddCategory}
                className="sm:col-span-3"
                data-testid="new-category-code-input"
              />
              <select
                value={newCatFormat}
                onChange={(e) =>
                  setNewCatFormat(e.target.value as LeagueMatchFormat)
                }
                disabled={!canAddCategory}
                className="flex h-9 w-full rounded-md border border-input bg-background px-2 text-xs sm:col-span-2"
                data-testid="new-category-format-select"
              >
                <option value="SINGLES">{t("formatSingles")}</option>
                <option value="DOUBLES">{t("formatDoubles")}</option>
              </select>
              <Button
                type="submit"
                size="sm"
                disabled={isAddingCategory || !canAddCategory}
                className="gap-1 sm:col-span-2"
                data-testid="add-category-btn"
              >
                <Plus className="h-3.5 w-3.5" />
                {nextCategoryIsPaid && canAddCategory
                  ? t("addExtraCategoryCta", {
                      cost: STANDALONE_TOURNAMENT_EXTRA_CATEGORY_COIN_COST
                    })
                  : t("addCategoryCta")}
              </Button>
            </form>

            {actionError ? (
              <p className="text-destructive text-xs">{actionError}</p>
            ) : null}

            <div className="space-y-2">
              {sortedCategories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted px-3 py-2 text-xs"
                  data-testid={`standalone-category-row-${cat.id}`}
                >
                  {editingCatId === cat.id ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <Input
                        value={editCatName}
                        onChange={(e) => setEditCatName(e.target.value)}
                        className="h-8 max-w-52 text-xs"
                        data-testid={`edit-standalone-category-name-input-${cat.id}`}
                      />
                      <Input
                        value={editCatCode}
                        onChange={(e) => setEditCatCode(e.target.value)}
                        className="h-8 max-w-32 text-xs"
                        data-testid={`edit-standalone-category-code-input-${cat.id}`}
                      />
                      <select
                        value={editCatFormat}
                        onChange={(e) =>
                          setEditCatFormat(e.target.value as LeagueMatchFormat)
                        }
                        className="flex h-8 rounded-md border border-input bg-background px-2 text-xs"
                      >
                        <option value="SINGLES">{t("formatSingles")}</option>
                        <option value="DOUBLES">{t("formatDoubles")}</option>
                      </select>
                      <Button
                        type="button"
                        size="sm"
                        disabled={isSavingCat}
                        onClick={() => void handleSaveCategory(cat.id)}
                        data-testid={`save-standalone-category-btn-${cat.id}`}
                      >
                        {t("saveCategoryCta")}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingCatId(null)}
                      >
                        {t("cancelCreate")}
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-foreground">
                          {cat.name}
                        </span>
                        <Badge variant="outline">{cat.code}</Badge>
                        <Badge variant="secondary">
                          {cat.matchFormat === "DOUBLES"
                            ? t("formatDoubles")
                            : t("formatSingles")}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => startEditCategory(cat)}
                          data-testid={`edit-standalone-category-btn-${cat.id}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={
                            tournament.categories.length <= 1 ||
                            cat.engineStatus !== "SETUP" ||
                            Boolean(cat.publishedAt)
                          }
                          title={
                            cat.engineStatus !== "SETUP" || Boolean(cat.publishedAt)
                              ? t("cannotDeleteStartedCategory")
                              : undefined
                          }
                          onClick={() =>
                            setPendingDelete({
                              type: "CATEGORY",
                              id: cat.id,
                              name: cat.name
                            })
                          }
                          data-testid={`delete-standalone-category-btn-${cat.id}`}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
              </div>
            ) : null}
          </div>
        ) : null}
        {tournament.canManage && <div className="border-t border-border/60 pt-4">
          <TournamentManagers key={tournament.id} scope="tournament" resourceId={tournament.id} />
        </div>}
      </Card>

      {/* Complete Banner */}
      {bracket?.canManage &&
      bracket.readyToPublish &&
      !bracket.config.publishedAt ? (
        <Card
          className="flex flex-wrap items-center justify-between gap-4 border-emerald-500/50 bg-card p-4"
          data-testid="complete-standalone-banner"
        >
          <div className="space-y-0.5">
            <h3 className="flex items-center gap-2 font-semibold text-foreground text-sm">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              {t("completeBannerTitle")}
            </h3>
            <p className="text-muted-foreground text-xs">
              {t("completeBannerSubtitle")}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            disabled={isCompleting}
            onClick={() => void handleCompleteBracket()}
            className="gap-1.5"
            data-testid="complete-standalone-btn"
          >
            <Trophy className="h-4 w-4" />
            {isCompleting
              ? t("completingTournament")
              : t("completeTournamentCta")}
          </Button>
        </Card>
      ) : null}

      {/* Setup Wizard or Active Bracket */}
      {isLoadingBracket && !bracket ? (
        <Card className="p-6 text-muted-foreground text-sm">...</Card>
      ) : null}

      {bracket && showWizard ? (
        <StandaloneSetupWizard
          bracket={bracket}
          tournamentId={tournament.id}
          onUpdated={(next) => {
            setBracket(next);
            setShowWizardOverride(false);
          }}
        />
      ) : null}

      {bracket && !showWizard ? (
        <div className="space-y-6">
          {/* Navigation Tabs: Final Standings (if finished) | Group Stage | Knockout Bracket | Competitors */}
          <div className="flex flex-wrap gap-2 border-b border-border/80 pb-3">
            {hasFinalStandings ? (
              <Button
                type="button"
                size="sm"
                variant={activeViewTab === "standings" ? "default" : "outline"}
                onClick={() => setActiveViewTab("standings")}
                className="gap-1.5"
                data-testid="bracket-subtab-standings"
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>{tBracket("tabFinalStandings")}</span>
                <Badge
                  variant="secondary"
                  className="ml-0.5 h-4 px-1.5 text-[10px]"
                >
                  {bracket.placementPreview.length}
                </Badge>
              </Button>
            ) : null}

            <Button
              type="button"
              size="sm"
              variant={activeViewTab === "groups" ? "default" : "outline"}
              onClick={() => setActiveViewTab("groups")}
              className="gap-1.5"
              data-testid="bracket-subtab-groups"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>{tBracket("tabGroupStage")}</span>
              <Badge variant="secondary" className="ml-0.5 h-4 px-1.5 text-[10px]">
                {bracket.groups.length}
              </Badge>
            </Button>

            <Button
              type="button"
              size="sm"
              variant={activeViewTab === "knockout" ? "default" : "outline"}
              onClick={() => setActiveViewTab("knockout")}
              className="gap-1.5"
              data-testid="bracket-subtab-knockout"
            >
              <GitMerge className="h-3.5 w-3.5" />
              <span>{tBracket("tabKnockoutBracket")}</span>
              <Badge variant="secondary" className="ml-0.5 h-4 px-1.5 text-[10px]">
                {bracket.knockoutMatches.length + (bracket.thirdPlaceMatch ? 1 : 0)}
              </Badge>
            </Button>

            <Button
              type="button"
              size="sm"
              variant={activeViewTab === "competitors" ? "default" : "outline"}
              onClick={() => setActiveViewTab("competitors")}
              className="gap-1.5"
              data-testid="bracket-subtab-competitors"
            >
              <Users className="h-3.5 w-3.5" />
              <span>{tBracket("tabCompetitors")}</span>
              <Badge variant="secondary" className="ml-0.5 h-4 px-1.5 text-[10px]">
                {bracket.participants.length}
              </Badge>
            </Button>
          </div>

          {activeViewTab === "standings" && hasFinalStandings ? (
            <TournamentStandingsView
              placementPreview={bracket.placementPreview}
              participants={bracket.participants}
              hasThirdPlaceMatch={bracket.config.hasThirdPlaceMatch}
              format={bracket.config.format}
              searchQuery={athleteSearch}
              tournamentName={tournament.name}
              categoryName={bracket.category.name}
              location={tournament.location}
              startsAt={tournament.startsAt}
              sharePath={`/tournaments/${encodeURIComponent(tournament.id)}`}
            />
          ) : null}

          {activeViewTab === "groups" ? (
            bracket.groups.length > 0 ? (
              <TournamentGroupsView
                bracket={bracket}
                leagueId=""
                bracketBaseUrlOverride={bracketRoot}
                searchQuery={athleteSearch}
                onSelectMatch={(m) => setSelectedMatchId(m.id)}
                onUpdated={setBracket}
                onAdvanceKnockout={handleAdvanceKnockout}
                isAdvancing={isAdvancing}
              />
            ) : (
              <Card className="p-6 text-center text-sm text-muted-foreground">
                {tBracket("noGroupsForFormat")}
              </Card>
            )
          ) : null}

          {activeViewTab === "knockout" ? (
            bracket.knockoutMatches.length > 0 || bracket.thirdPlaceMatch ? (
              <TournamentBracketTree
                knockoutMatches={bracket.knockoutMatches}
                thirdPlaceMatch={bracket.thirdPlaceMatch}
                canManage={bracket.canManage}
                isProjected={Boolean(bracket.isKnockoutProjected)}
                groups={bracket.groups}
                canAdvanceKnockout={Boolean(
                  bracket.canManage &&
                    bracket.config.format === "GROUPS_AND_KNOCKOUT" &&
                    bracket.allGroupMatchesCompleted &&
                    !bracket.hasUnresolvedGroupTies &&
                    (bracket.knockoutMatches.length === 0 ||
                      bracket.isKnockoutProjected)
                )}
                isAdvancingKnockout={isAdvancing}
                onAdvanceKnockout={handleAdvanceKnockout}
                searchQuery={athleteSearch}
                onSelectMatch={(m) => setSelectedMatchId(m.id)}
                placementPreview={bracket.placementPreview}
                participants={bracket.participants}
                isFinished={Boolean(
                  bracket.config.publishedAt || bracket.readyToPublish
                )}
              />
            ) : (
              <Card className="flex flex-wrap items-center justify-between gap-3 p-6 text-sm text-muted-foreground">
                <span>
                  {bracket.config.format === "ROUND_ROBIN_ONLY"
                    ? tBracket("noKnockoutForFormat")
                    : tBracket("noKnockoutYet")}
                </span>
                {bracket.canManage &&
                bracket.config.format === "GROUPS_AND_KNOCKOUT" &&
                bracket.allGroupMatchesCompleted &&
                !bracket.hasUnresolvedGroupTies ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={isAdvancing}
                    onClick={() => void handleAdvanceKnockout()}
                    className="gap-1.5"
                  >
                    <span>
                      {isAdvancing
                        ? tBracket("advancingKnockout")
                        : tBracket("advanceKnockoutCta")}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                ) : null}
              </Card>
            )
          ) : null}

          {activeViewTab === "competitors" ? (
            <TournamentCompetitorsView
              bracket={bracket}
              searchQuery={athleteSearch}
              canManage={bracket.canManage}
              onEditParticipant={
                bracket.canManage ? (p) => setEditingParticipant(p) : undefined
              }
            />
          ) : null}
        </div>
      ) : null}

      {bracket && selectedMatch ? (
        <TournamentMatchScoreModal<StandaloneBracketResponseView>
          leagueId=""
          stageId={tournament.id}
          categoryId={selectedCategoryId}
          bracketBaseUrlOverride={bracketRoot}
          matchFormat={bracket.category.matchFormat}
          match={selectedMatch}
          participants={bracket.participants}
          tournamentStartsAt={tournament.startsAt}
          onClose={() => setSelectedMatchId(null)}
          onUpdated={setBracket}
        />
      ) : null}

      {bracket && editingParticipant ? (
        <CompetitorEditModal
          open={Boolean(editingParticipant)}
          tournamentId={tournament.id}
          entryId={selectedCategoryId}
          matchFormat={bracket.category.matchFormat}
          participant={editingParticipant}
          onClose={() => setEditingParticipant(null)}
          onUpdated={(next) => {
            setBracket(next);
            setEditingParticipant(null);
          }}
        />
      ) : null}

      <ConfirmDeleteModal
        open={pendingDelete !== null}
        title={
          pendingDelete?.type === "TOURNAMENT"
            ? t("deleteTournamentConfirmTitle")
            : t("deleteCategoryConfirmTitle")
        }
        description={
          pendingDelete?.type === "TOURNAMENT"
            ? t("deleteTournamentConfirmDesc")
            : t("deleteCategoryConfirmDesc")
        }
        targetName={pendingDelete?.name ?? ""}
        cancelLabel={t("cancelCreate")}
        confirmLabel={
          pendingDelete?.type === "TOURNAMENT"
            ? t("deleteTournamentCta")
            : t("deleteCategoryCta")
        }
        isDeleting={isDeleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
