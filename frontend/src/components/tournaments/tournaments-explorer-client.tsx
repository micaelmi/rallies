"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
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
import { MascotLottie } from "@/components/shared/mascot-lottie";
import { TactileButton } from "@/components/shared/tactile-button";
import { tactileButtonClasses } from "@/components/shared/tactile-button-styles";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DateTimePickerInput } from "@/components/ui/date-picker";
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

      <Card className="relative overflow-hidden p-6 sm:p-8">
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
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

          <TactileButton
            type="button"
            tone={showCreateForm ? "slate" : "blue"}
            onClick={() => setShowCreateForm((prev) => !prev)}
            data-testid="toggle-create-tournament-btn"
            className="gap-1.5"
          >
            <Plus className="h-4 w-4" />
            <span>{showCreateForm ? t("cancelCreate") : t("createToggle")}</span>
          </TactileButton>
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
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {myTournaments.map((item) => {
              const startDate = new Date(item.startsAt);
              const dayStr = String(startDate.getDate());
              const monthStr = new Intl.DateTimeFormat(
                locale === "pt-BR" ? "pt-BR" : "en-US",
                { month: "short" }
              )
                .format(startDate)
                .replace(".", "")
                .toUpperCase();

              return (
                <Card
                  key={item.id}
                  className="group relative flex h-full cursor-pointer flex-col justify-between overflow-visible rounded-2xl border border-primary/40 bg-card shadow-md transition-all hover:-translate-y-0.5 hover:border-primary"
                  data-testid={`my-tournament-card-${item.id}`}
                >
                  <div>
                    <div className="relative h-16 w-full overflow-hidden rounded-t-2xl bg-[linear-gradient(135deg,#0B3B60_0%,#152847_55%,#1D4ED8_100%)] px-4 pt-3">
                      <Badge
                        variant="outline"
                        className="border-white/25 bg-black/35 text-[10px] font-semibold text-white"
                      >
                        {t(`statusLabels.${item.status}`)}
                      </Badge>
                    </div>

                    <div className="pointer-events-none absolute -top-2.5 right-3 z-10 rotate-2 rounded-xl border-2 border-background bg-[#FF9F1C] px-2.5 py-1 text-center text-slate-950 shadow-lg">
                      <p className="font-display text-base font-extrabold leading-none tabular-nums">
                        {dayStr}
                      </p>
                      <p className="font-display text-[10px] font-extrabold uppercase leading-tight">
                        {monthStr}
                      </p>
                    </div>

                    <div className="space-y-2.5 p-5">
                      <h3 className="font-heading line-clamp-2 text-lg font-bold text-foreground transition-colors group-hover:text-primary">
                        {item.name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="h-3.5 w-3.5 text-primary" />
                          {dateFormatter.format(startDate)}
                        </span>
                        {item.location ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-primary" />
                            {item.location}
                          </span>
                        ) : null}
                      </div>
                      <div className="pt-1">
                        <Badge variant="outline" className="gap-1.5 border-border bg-muted text-xs tabular-nums">
                          <GitMerge className="h-3 w-3 text-primary" />
                          <span>{t("categoriesCount", { count: item.categoriesCount })}</span>
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 border-t border-dashed border-border px-5 py-4">
                    <Link
                      href={`/tournaments/${encodeURIComponent(item.id)}`}
                      className={tactileButtonClasses(
                        "blue",
                        "sm",
                        "flex-1 after:absolute after:inset-0 after:z-0"
                      )}
                      data-testid={`open-tournament-btn-${item.id}`}
                    >
                      <span>{t("openTournamentCta")}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setPendingDelete(item)}
                      className="relative z-10 text-muted-foreground hover:text-destructive"
                      data-testid={`delete-my-tournament-btn-${item.id}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="space-y-3" data-testid="public-tournaments-section">
        <h2 className="font-semibold text-foreground text-lg">
          {t("publicTournamentsTitle")}
        </h2>
        {publicTournaments.length === 0 ? (
          <Card className="flex flex-col items-center border-dashed p-8 text-center">
            <MascotLottie variant="emptyTable" alt={t("publicTournamentsTitle")} className="mb-3 h-24 w-24" />
            <p className="text-sm text-muted-foreground">{t("emptyPublic")}</p>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {publicTournaments.map((item) => {
              const startDate = new Date(item.startsAt);
              const dayStr = String(startDate.getDate());
              const monthStr = new Intl.DateTimeFormat(
                locale === "pt-BR" ? "pt-BR" : "en-US",
                { month: "short" }
              )
                .format(startDate)
                .replace(".", "")
                .toUpperCase();

              return (
                <Link
                  key={item.id}
                  href={`/tournaments/${encodeURIComponent(item.id)}`}
                  data-testid={`tournament-card-${item.id}`}
                  className="block h-full"
                >
                  <Card className="group relative flex h-full cursor-pointer flex-col justify-between overflow-visible rounded-2xl border border-border bg-card shadow-md transition-all hover:-translate-y-0.5 hover:border-primary">
                    <div>
                      <div className="relative h-16 w-full overflow-hidden rounded-t-2xl bg-[linear-gradient(135deg,#0B3B60_0%,#152847_55%,#4A1021_100%)] px-4 pt-3">
                        <Badge
                          variant="outline"
                          className="border-white/25 bg-black/35 text-[10px] font-semibold text-white"
                        >
                          {t(`statusLabels.${item.status}`)}
                        </Badge>
                      </div>

                      <div className="pointer-events-none absolute -top-2.5 right-3 z-10 rotate-2 rounded-xl border-2 border-background bg-[#FF9F1C] px-2.5 py-1 text-center text-slate-950 shadow-lg">
                        <p className="font-display text-base font-extrabold leading-none tabular-nums">
                          {dayStr}
                        </p>
                        <p className="font-display text-[10px] font-extrabold uppercase leading-tight">
                          {monthStr}
                        </p>
                      </div>

                      <div className="space-y-2.5 p-5">
                        <h3 className="font-heading line-clamp-2 text-lg font-bold text-foreground transition-colors group-hover:text-primary">
                          {item.name}
                        </h3>
                        {item.description ? (
                          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                            {item.description}
                          </p>
                        ) : null}

                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Calendar className="h-3.5 w-3.5 text-primary" />
                            {dateFormatter.format(startDate)}
                          </span>
                          {item.location ? (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-primary" />
                              {item.location}
                            </span>
                          ) : null}
                        </div>

                        <div className="pt-1">
                          <Badge variant="outline" className="gap-1.5 border-border bg-muted text-xs tabular-nums">
                            <GitMerge className="h-3 w-3 text-primary" />
                            <span>{t("categoriesCount", { count: item.categoriesCount })}</span>
                          </Badge>
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-dashed border-border px-5 py-4">
                      <span className={tactileButtonClasses("blue", "sm", "w-full")}>
                        <span>{t("openTournamentCta")}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
