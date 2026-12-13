"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  Coins,
  GitMerge,
  MapPin,
  Plus,
  Search,
  Trash2
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { ConfirmDeleteModal } from "@/components/shared/confirm-delete-modal";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { dispatchWalletUpdated } from "@/components/wallet/wallet-balance-badge";
import type {
  LeagueMatchFormat,
  LeagueVisibility
} from "@/components/leagues/league-types";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
import {
  STANDALONE_TOURNAMENT_CATEGORY_WINDOW_DAYS,
  STANDALONE_TOURNAMENT_CREATE_COIN_COST,
  STANDALONE_TOURNAMENT_EXTRA_CATEGORY_COIN_COST,
  STANDALONE_TOURNAMENT_INCLUDED_CATEGORIES,
  type StandaloneTournamentSummaryView
} from "./tournament-types";

function getDefaultStartsAtLocal(): string {
  const nextDay = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const yyyy = nextDay.getFullYear();
  const mm = String(nextDay.getMonth() + 1).padStart(2, "0");
  const dd = String(nextDay.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T09:00`;
}

type TournamentsExplorerClientProps = {
  initialTournaments: StandaloneTournamentSummaryView[];
};

export function TournamentsExplorerClient({
  initialTournaments
}: TournamentsExplorerClientProps) {
  const t = useTranslations("tournaments");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();

  const [publicTournaments, setPublicTournaments] =
    useState<StandaloneTournamentSummaryView[]>(initialTournaments);
  const [myTournaments, setMyTournaments] = useState<
    StandaloneTournamentSummaryView[]
  >([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create form state
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [startsAt, setStartsAt] = useState(getDefaultStartsAtLocal);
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
    async (queryText: string) => {
      const params = new URLSearchParams();
      if (queryText.trim()) params.set("name", queryText.trim());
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
        setPublicTournaments(data.items ?? []);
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
        setMyTournaments(mineData.items ?? []);
      }
    },
    [getToken, locale]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadTournaments(searchQuery);
    }, 200);
    return () => clearTimeout(timer);
  }, [loadTournaments, searchQuery]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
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

      const balRes = await fetch(`${getApiBaseUrl()}/wallet/balance`, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        cache: "no-store"
      }).catch(() => null);
      if (balRes?.ok) {
        const bal = (await balRes.json()) as { balance: number };
        dispatchWalletUpdated(bal.balance);
      }

      await loadTournaments(searchQuery);
    } finally {
      setIsCreating(false);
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
        await loadTournaments(searchQuery);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const dateFormatter = new Intl.DateTimeFormat(
    locale === "pt-BR" ? "pt-BR" : "en-US",
    { dateStyle: "medium" }
  );

  return (
    <div className="space-y-8">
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

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <GitMerge className="h-4 w-4" />
            <span>{t("eyebrow")}</span>
          </div>
          <h1 className="font-bold text-foreground text-2xl sm:text-3xl tracking-tight">
            {t("explorerTitle")}
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {t("explorerSubtitle")}
          </p>
        </div>

        <Button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
          data-testid="toggle-create-tournament-btn"
          className="gap-1.5"
        >
          <Plus className="h-4 w-4" />
          <span>{showCreateForm ? t("cancelCreate") : t("createToggle")}</span>
        </Button>
      </div>

      {createdTournament ? (
        <Card
          className="border-emerald-500/40 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-3"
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

      {showCreateForm ? (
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

            <label className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                {t("startsAtLabel")}
              </span>
              <Input
                type="datetime-local"
                required
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                data-testid="create-tournament-starts-input"
              />
            </label>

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

            <label className="space-y-1 sm:col-span-2">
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

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t("searchPlaceholder")}
          className="pl-9"
          data-testid="tournaments-search-input"
        />
      </div>

      {myTournaments.length > 0 ? (
        <section className="space-y-3" data-testid="my-tournaments-section">
          <h2 className="font-semibold text-foreground text-lg">
            {t("myTournamentsTitle")}
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {myTournaments.map((item) => (
              <Card
                key={item.id}
                className="p-5 flex flex-col justify-between gap-4 border-primary/25"
                data-testid={`my-tournament-card-${item.id}`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/tournaments/${encodeURIComponent(item.id)}`}
                      className="font-semibold text-foreground text-base hover:text-primary transition-colors"
                    >
                      {item.name}
                    </Link>
                    <Badge variant="outline" className="text-[10px] shrink-0">
                      {t(`statusLabels.${item.status}`)}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {dateFormatter.format(new Date(item.startsAt))}
                    </span>
                    {item.location ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {item.location}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3">
                  <span className="text-xs text-muted-foreground">
                    {t("categoriesCount", { count: item.categoriesCount })}
                  </span>
                  <div className="flex items-center gap-1">
                    <Link
                      href={`/tournaments/${encodeURIComponent(item.id)}`}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" })
                      )}
                      data-testid={`open-tournament-btn-${item.id}`}
                    >
                      {t("editTournamentCta").replace(" Tournament", "").replace(" Torneio", "")}
                    </Link>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setPendingDelete(item)}
                      className="text-muted-foreground hover:text-destructive"
                      data-testid={`delete-my-tournament-btn-${item.id}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-3" data-testid="public-tournaments-section">
        <h2 className="font-semibold text-foreground text-lg">
          {t("publicTournamentsTitle")}
        </h2>
        {publicTournaments.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            {t("emptyPublic")}
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {publicTournaments.map((item) => (
              <Link
                key={item.id}
                href={`/tournaments/${encodeURIComponent(item.id)}`}
                data-testid={`tournament-card-${item.id}`}
              >
                <Card className="h-full p-5 flex flex-col justify-between gap-4 hover:border-primary/50 transition-colors">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-foreground text-base">
                        {item.name}
                      </h3>
                      <Badge variant="secondary" className="text-[10px] shrink-0">
                        {t(`statusLabels.${item.status}`)}
                      </Badge>
                    </div>
                    {item.description ? (
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {item.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {dateFormatter.format(new Date(item.startsAt))}
                    </span>
                    <span>
                      {t("categoriesCount", { count: item.categoriesCount })}
                    </span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
