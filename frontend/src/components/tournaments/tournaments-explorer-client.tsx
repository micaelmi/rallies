"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { Coins, GitMerge, Plus, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { ConfirmDeleteModal } from "@/components/shared/confirm-delete-modal";
import { TactileButton } from "@/components/shared/tactile-button";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DateTimePickerInput } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { dispatchWalletUpdated } from "@/components/wallet/wallet-balance-badge";
import type {
  LeagueMatchFormat,
  LeagueVisibility,
  TournamentStatus
} from "@/components/leagues/league-types";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
import { TournamentCarousel } from "./tournament-carousel";
import { TournamentImageUpload } from "./tournament-image-upload";
import {
  STANDALONE_TOURNAMENT_CATEGORY_WINDOW_DAYS,
  STANDALONE_TOURNAMENT_CREATE_COIN_COST,
  STANDALONE_TOURNAMENT_EXTRA_CATEGORY_COIN_COST,
  STANDALONE_TOURNAMENT_INCLUDED_CATEGORIES,
  type StandaloneTournamentSummaryView
} from "./tournament-types";

type StatusFilterValue = "ALL" | Exclude<TournamentStatus, "DRAFT" | "ARCHIVED">;

function getDefaultStartsAtLocal(): string {
  const nextDay = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const yyyy = nextDay.getFullYear();
  const mm = String(nextDay.getMonth() + 1).padStart(2, "0");
  const dd = String(nextDay.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T09:00`;
}

function sortByMostRecentDate(
  items: StandaloneTournamentSummaryView[]
): StandaloneTournamentSummaryView[] {
  return [...items].sort((a, b) => {
    const startDiff =
      new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime();
    if (startDiff !== 0) return startDiff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

function isPastTournament(item: StandaloneTournamentSummaryView): boolean {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const effectiveDate = new Date(item.endsAt ?? item.startsAt);
  if (Number.isNaN(effectiveDate.getTime())) return false;
  return effectiveDate.getTime() < startOfToday.getTime();
}

type TournamentsExplorerClientProps = {
  initialTournaments: StandaloneTournamentSummaryView[];
};

export function TournamentsExplorerClient({
  initialTournaments
}: TournamentsExplorerClientProps) {
  const t = useTranslations("tournaments");
  const locale = useLocale();
  const { isLoaded, isSignedIn } = useAuth();
  const getToken = useOptionalAuthToken();

  const [publicTournaments, setPublicTournaments] = useState<
    StandaloneTournamentSummaryView[]
  >(() =>
    sortByMostRecentDate(
      initialTournaments.filter(
        (item) => item.status !== "DRAFT" && item.status !== "ARCHIVED"
      )
    )
  );
  const [myTournaments, setMyTournaments] = useState<
    StandaloneTournamentSummaryView[]
  >([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>("ALL");
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create form state
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [startsAt, setStartsAt] = useState(getDefaultStartsAtLocal);
  const [endsAt, setEndsAt] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<LeagueVisibility>("PUBLIC");
  const [initialCatName, setInitialCatName] = useState("Open Singles");
  const [initialCatCode, setInitialCatCode] = useState("OPEN");
  const [initialMatchFormat, setInitialMatchFormat] =
    useState<LeagueMatchFormat>("SINGLES");

  const [isCreating, setIsCreating] = useState(false);
  const [insufficientCoins, setInsufficientCoins] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdTournament, setCreatedTournament] =
    useState<StandaloneTournamentSummaryView | null>(null);

  const [pendingDelete, setPendingDelete] =
    useState<StandaloneTournamentSummaryView | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadTournaments = useCallback(
    async (queryText: string, selectedStatus: StatusFilterValue) => {
      const params = new URLSearchParams();
      if (queryText.trim()) params.set("name", queryText.trim());
      if (selectedStatus !== "ALL") params.set("status", selectedStatus);
      params.set("limit", "50");

      const res = await fetch(
        `${getApiBaseUrl()}/tournaments?${params.toString()}`,
        {
          headers: { "x-locale": locale },
          cache: "no-store"
        }
      ).catch(() => null);
      if (res?.ok) {
        const data = (await res.json()) as {
          items: StandaloneTournamentSummaryView[];
        };
        setPublicTournaments(
          sortByMostRecentDate(
            (data.items ?? []).filter(
              (item) => item.status !== "DRAFT" && item.status !== "ARCHIVED"
            )
          )
        );
      }

      const token = await getToken();
      const mineRes = await fetch(`${getApiBaseUrl()}/tournaments/mine`, {
        headers: {
          "x-locale": locale,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        cache: "no-store"
      }).catch(() => null);
      if (mineRes?.ok) {
        const mineData = (await mineRes.json()) as {
          items: StandaloneTournamentSummaryView[];
        };
        setMyTournaments(sortByMostRecentDate(mineData.items ?? []));
      }
    },
    [getToken, locale]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadTournaments(searchQuery, statusFilter);
    }, 200);
    return () => clearTimeout(timer);
  }, [loadTournaments, searchQuery, statusFilter]);

  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      setShowCreateForm(false);
    }
  }, [isLoaded, isSignedIn]);

  const filteredMyTournaments = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    return sortByMostRecentDate(
      myTournaments.filter((item) => {
        if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
        if (!trimmed) return true;
        return (
          item.name.toLowerCase().includes(trimmed) ||
          (item.location ?? "").toLowerCase().includes(trimmed) ||
          (item.description ?? "").toLowerCase().includes(trimmed)
        );
      })
    );
  }, [myTournaments, searchQuery, statusFilter]);

  const { activePublicTournaments, pastPublicTournaments } = useMemo(() => {
    const sorted = sortByMostRecentDate(
      publicTournaments.filter(
        (item) => item.status !== "DRAFT" && item.status !== "ARCHIVED"
      )
    );
    const active: StandaloneTournamentSummaryView[] = [];
    const past: StandaloneTournamentSummaryView[] = [];
    for (const item of sorted) {
      if (isPastTournament(item)) {
        past.push(item);
      } else {
        active.push(item);
      }
    }
    return {
      activePublicTournaments: active,
      pastPublicTournaments: past
    };
  }, [publicTournaments]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded || !isSignedIn) return;
    if (!name.trim()) return;
    if (endsAt && new Date(endsAt).getTime() < new Date(startsAt).getTime()) {
      setErrorMessage(t("endsAtBeforeStartsAtError"));
      return;
    }
    setIsCreating(true);
    setErrorMessage(null);
    setInsufficientCoins(false);
    setCreatedTournament(null);
    try {
      const token = await getToken();
      const res = await fetch(`${getApiBaseUrl()}/tournaments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-locale": locale,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          name: name.trim(),
          ...(location.trim() ? { location: location.trim() } : {}),
          ...(description.trim() ? { description: description.trim() } : {}),
          startsAt: new Date(startsAt).toISOString(),
          ...(endsAt ? { endsAt: new Date(endsAt).toISOString() } : {}),
          ...(imageUrl ? { imageUrl } : {}),
          visibility,
          initialCategoryName: initialCatName.trim() || "Open Singles",
          initialCategoryCode:
            (initialCatCode.trim() || "OPEN").toUpperCase(),
          initialMatchFormat,
          idempotencyKey: crypto.randomUUID()
        })
      });

      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as {
          error?: { code?: string; details?: { message?: string } };
        } | null;
        if (
          res.status === 402 ||
          payload?.error?.code === "INSUFFICIENT_BALANCE"
        ) {
          setInsufficientCoins(true);
        } else {
          setErrorMessage(
            payload?.error?.details?.message ??
              payload?.error?.code ??
              "Could not create tournament"
          );
        }
        return;
      }

      const created = (await res.json()) as StandaloneTournamentSummaryView;
      setCreatedTournament(created);
      setShowCreateForm(false);
      setName("");
      setLocation("");
      setDescription("");
      setEndsAt("");
      setImageUrl(null);

      const balRes = await fetch(`${getApiBaseUrl()}/wallet/balance`, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        cache: "no-store"
      }).catch(() => null);
      if (balRes?.ok) {
        const bal = (await balRes.json()) as { balance: number };
        dispatchWalletUpdated(bal.balance);
      }

      await loadTournaments(searchQuery, statusFilter);
    } finally {
      setIsCreating(false);
    }
  };

  const handleArchiveToggle = async (item: StandaloneTournamentSummaryView) => {
    const token = await getToken();
    const nextStatus: TournamentStatus =
      item.status === "ARCHIVED" ? "IN_PROGRESS" : "ARCHIVED";
    const res = await fetch(
      `${getApiBaseUrl()}/tournaments/${encodeURIComponent(item.id)}`,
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
      await loadTournaments(searchQuery, statusFilter);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      const token = await getToken();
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
        await loadTournaments(searchQuery, statusFilter);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-10">
      <ConfirmDeleteModal
        open={Boolean(pendingDelete)}
        title={t("deleteTournamentConfirmTitle")}
        description={t("deleteTournamentConfirmDesc")}
        targetName={pendingDelete?.name ?? ""}
        cancelLabel={t("cancelCreate")}
        confirmLabel={t("deleteTournamentCta")}
        isDeleting={isDeleting}
        onCancel={() => !isDeleting && setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />

      <Card className="relative overflow-hidden p-6 sm:p-8">
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-lime [.light_&]:text-brand-lime-ink">
              <GitMerge className="h-4 w-4" />
              <span>{t("eyebrow")}</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t("explorerTitle")}
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              {t("explorerSubtitle")}
            </p>
          </div>

          {isLoaded && isSignedIn ? (
            <TactileButton
              type="button"
              tone={showCreateForm ? "slate" : "blue"}
              onClick={() => setShowCreateForm((prev) => !prev)}
              data-testid="toggle-create-tournament-btn"
              className="gap-1.5"
            >
              <Plus
                className={cn(
                  "h-4 w-4 transition-transform duration-200",
                  showCreateForm && "rotate-45"
                )}
              />
              <span>{showCreateForm ? t("cancelCreate") : t("createToggle")}</span>
            </TactileButton>
          ) : null}
        </div>
      </Card>

      {createdTournament ? (
        <Card
          className="border-emerald-500/50 bg-card p-4 flex flex-wrap items-center justify-between gap-3"
          data-testid="tournament-created-banner"
        >
          <span className="text-sm font-medium text-emerald-200">
            {t("createdSuccess")}
          </span>
          <Link
            href={`/tournaments/${encodeURIComponent(createdTournament.id)}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            data-testid="open-created-tournament-link"
          >
            {createdTournament.name}
          </Link>
        </Card>
      ) : null}

      {showCreateForm && isLoaded && isSignedIn ? (
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-foreground text-base">
              {t("createToggle")}
            </h2>
            <Badge variant="outline" className="gap-1">
              <Coins className="h-3.5 w-3.5 text-amber-400" />
              <span>{STANDALONE_TOURNAMENT_CREATE_COIN_COST} Coins</span>
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            {t("createCostNotice", {
              cost: STANDALONE_TOURNAMENT_CREATE_COIN_COST,
              included: STANDALONE_TOURNAMENT_INCLUDED_CATEGORIES,
              extraCost: STANDALONE_TOURNAMENT_EXTRA_CATEGORY_COIN_COST,
              windowDays: STANDALONE_TOURNAMENT_CATEGORY_WINDOW_DAYS
            })}
          </p>

          {insufficientCoins ? (
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
              data-testid="tournament-insufficient-coins-banner"
            >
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

          {errorMessage ? (
            <p className="text-xs text-destructive">{errorMessage}</p>
          ) : null}

          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("nameLabel")}
              </span>
              <Input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("namePlaceholder")}
                data-testid="create-tournament-name-input"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("locationLabel")}
              </span>
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={t("locationPlaceholder")}
                data-testid="create-tournament-location-input"
              />
            </label>

            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("startsAtLabel")}
              </span>
              <DateTimePickerInput
                required
                value={startsAt}
                onChange={setStartsAt}
                testId="create-tournament-starts-input"
              />
            </div>

            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("endsAtLabel")}
              </span>
              <DateTimePickerInput
                value={endsAt}
                onChange={setEndsAt}
                min={startsAt || undefined}
                defaultDate={startsAt}
                testId="create-tournament-ends-input"
              />
            </div>

            <div className="sm:col-span-2">
              <TournamentImageUpload
                label={t("imageLabel")}
                hint={t("imageHint")}
                value={imageUrl}
                onChange={setImageUrl}
                testId="create-tournament-image-input"
              />
            </div>

            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("visibilityLabel")}
              </span>
              <select
                value={visibility}
                onChange={(e) =>
                  setVisibility(e.target.value as LeagueVisibility)
                }
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                data-testid="create-tournament-visibility-select"
              >
                <option value="PUBLIC">{t("visibilityPublic")}</option>
                <option value="PRIVATE">{t("visibilityPrivate")}</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("descriptionLabel")}
              </span>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("descriptionPlaceholder")}
                data-testid="create-tournament-desc-input"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("initialCategoryNameLabel")}
              </span>
              <Input
                required
                minLength={2}
                value={initialCatName}
                onChange={(e) => setInitialCatName(e.target.value)}
                data-testid="create-tournament-cat-name-input"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("initialCategoryCodeLabel")}
                </span>
                <Input
                  required
                  minLength={2}
                  value={initialCatCode}
                  onChange={(e) => setInitialCatCode(e.target.value)}
                  data-testid="create-tournament-cat-code-input"
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("initialMatchFormatLabel")}
                </span>
                <select
                  value={initialMatchFormat}
                  onChange={(e) =>
                    setInitialMatchFormat(e.target.value as LeagueMatchFormat)
                  }
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                  data-testid="create-tournament-cat-format-select"
                >
                  <option value="SINGLES">{t("formatSingles")}</option>
                  <option value="DOUBLES">{t("formatDoubles")}</option>
                </select>
              </label>
            </div>

            <div className="sm:col-span-2 flex justify-end pt-2">
              <Button
                type="submit"
                disabled={isCreating}
                data-testid="create-tournament-submit-btn"
              >
                {isCreating ? t("creatingSubmit") : t("createSubmit")}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {/* Search + Status Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="pl-9"
            data-testid="tournaments-search-input"
          />
        </div>

        <select
          aria-label={t("statusFilterLabel")}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilterValue)}
          className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm sm:w-52"
          data-testid="tournaments-status-filter"
        >
          <option value="ALL">{t("statusFilterAll")}</option>
          <option value="IN_PROGRESS">{t("statusLabels.IN_PROGRESS")}</option>
          <option value="COMPLETED">{t("statusLabels.COMPLETED")}</option>
          <option value="CANCELLED">{t("statusLabels.CANCELLED")}</option>
        </select>
      </div>

      {/* Tournament Carousel Rows */}
      <div className="space-y-10">
        {filteredMyTournaments.length > 0 ? (
          <TournamentCarousel
            title={t("myTournamentsTitle")}
            items={filteredMyTournaments}
            locale={locale}
            emptyLabel={t("emptyPublic")}
            sectionTestId="my-tournaments-section"
            variant="mine"
            onArchive={(item) => void handleArchiveToggle(item)}
            onDelete={setPendingDelete}
          />
        ) : null}

        <TournamentCarousel
          title={t("activePublicTournamentsTitle")}
          items={activePublicTournaments}
          locale={locale}
          emptyLabel={t("emptyActivePublic")}
          sectionTestId="public-tournaments-section"
          variant="public"
        />

        <TournamentCarousel
          title={t("pastTournamentsTitle")}
          subtitle={t("pastTournamentsSubtitle")}
          items={pastPublicTournaments}
          locale={locale}
          emptyLabel={t("emptyPast")}
          sectionTestId="past-tournaments-section"
          variant="past"
        />
      </div>
    </div>
  );
}
