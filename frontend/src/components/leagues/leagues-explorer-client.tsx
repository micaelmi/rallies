"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Calendar,
  Coins,
  Plus,
  Search,
  Shield,
  Trophy,
  Upload,
  Users,
  X
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { MascotLottie } from "@/components/shared/mascot-lottie";
import { ClubShieldCrest } from "@/components/shared/sport-svgs";
import { TactileButton } from "@/components/shared/tactile-button";
import { tactileButtonClasses } from "@/components/shared/tactile-button-styles";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { dispatchWalletUpdated } from "@/components/wallet/wallet-balance-badge";
import { getApiBaseUrl } from "@/lib/api/config";
import { compressImageForUpload } from "@/lib/image-compression";
import { cn } from "@/lib/utils";
import {
  DEFAULT_POINT_SCHEME_RULES,
  LEAGUE_MONTHLY_COIN_COST,
  type LeagueDetailView,
  type LeagueSummaryView,
  type LeagueVisibility
} from "./league-types";

type LeaguesExplorerClientProps = {
  initialLeagues: LeagueSummaryView[];
};

export function LeaguesExplorerClient({
  initialLeagues
}: LeaguesExplorerClientProps) {
  const t = useTranslations("leagues");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();

  const [leagues, setLeagues] = useState<LeagueSummaryView[]>(initialLeagues);
  const [myLeagues, setMyLeagues] = useState<LeagueSummaryView[]>([]);
  const [canShowCreate, setCanShowCreate] = useState(false);

  const [nameFilter, setNameFilter] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create League form state
  const [leagueName, setLeagueName] = useState("");
  const [leagueSlug, setLeagueSlug] = useState("");
  const [visibility, setVisibility] = useState<LeagueVisibility>("PUBLIC");
  const [description, setDescription] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [initialSeasonName, setInitialSeasonName] = useState("2026");
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [insufficientCoins, setInsufficientCoins] = useState(false);
  const [createSuccessSlug, setCreateSuccessSlug] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadManaged() {
      try {
        const token = await getToken();
        const headers: Record<string, string> = { "x-locale": locale };
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const identityRes = await fetch(`${getApiBaseUrl()}/identity/me`, {
          headers,
          cache: "no-store"
        }).catch(() => null);

        if (!active) return;
        const signedIn = Boolean(identityRes?.ok);
        setCanShowCreate(signedIn);

        if (!signedIn) {
          setMyLeagues([]);
          return;
        }

        const mineRes = await fetch(`${getApiBaseUrl()}/leagues/mine`, {
          headers,
          cache: "no-store"
        }).catch(() => null);

        if (!active || !mineRes?.ok) return;
        const data = (await mineRes.json().catch(() => null)) as {
          items?: LeagueSummaryView[];
        } | null;
        if (data?.items) {
          setMyLeagues(data.items);
        }
      } catch {
        // Ignore auth probe errors cleanly
      }
    }

    void loadManaged();
    return () => {
      active = false;
    };
  }, [getToken, locale]);

  const runSearch = useCallback(
    async (queryName: string) => {
      setIsSearching(true);
      try {
        const params = new URLSearchParams();
        if (queryName.trim()) {
          params.set("name", queryName.trim());
        }
        const qs = params.toString();
        const res = await fetch(
          `${getApiBaseUrl()}/leagues${qs ? `?${qs}` : ""}`,
          {
            headers: { "x-locale": locale },
            cache: "no-store"
          }
        );
        if (!res.ok) return;
        const data = (await res.json()) as { items: LeagueSummaryView[] };
        setLeagues(data.items ?? []);
      } finally {
        setIsSearching(false);
      }
    },
    [locale]
  );

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSearch(nameFilter);
  };

  const handleClearSearch = async () => {
    setNameFilter("");
    await runSearch("");
  };

  const handleLogoFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingLogo(true);
    setCreateError(null);
    try {
      const optimized = await compressImageForUpload(file, {
        maxWidthOrHeight: 512
      });
      const formData = new FormData();
      formData.append("file", optimized);

      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/uploads/images?purpose=league_logo`,
        {
          method: "POST",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: formData
        }
      );
      if (res.ok) {
        const data = (await res.json()) as { url?: string };
        if (data.url) setLogoUrl(data.url);
      }
    } finally {
      setIsUploadingLogo(false);
      e.target.value = "";
    }
  };

  const handleCreateLeague = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setCreateError(null);
    setInsufficientCoins(false);
    setCreateSuccessSlug(null);

    try {
      const token = await getToken();
      const res = await fetch(`${getApiBaseUrl()}/leagues`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-locale": locale,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          name: leagueName.trim(),
          ...(leagueSlug.trim() ? { slug: leagueSlug.trim() } : {}),
          ...(description.trim() ? { description: description.trim() } : {}),
          ...(logoUrl.trim() ? { logoUrl: logoUrl.trim() } : {}),
          visibility,
          ...(initialSeasonName.trim()
            ? { initialSeasonName: initialSeasonName.trim() }
            : {}),
          defaultPointSchemeRules: DEFAULT_POINT_SCHEME_RULES,
          idempotencyKey: crypto.randomUUID()
        })
      });

      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as {
          error?: { code?: string };
        } | null;
        if (res.status === 402 || payload?.error?.code === "INSUFFICIENT_BALANCE") {
          setInsufficientCoins(true);
          return;
        }
        setCreateError(payload?.error?.code ?? "CREATE_FAILED");
        return;
      }

      const created = (await res.json()) as LeagueDetailView;
      const summary: LeagueSummaryView = {
        id: created.id,
        slug: created.slug,
        name: created.name,
        description: created.description,
        logoUrl: created.logoUrl,
        ownerId: created.ownerId,
        visibility: created.visibility,
        monthlyCoinCost: created.monthlyCoinCost,
        billingStatus: created.billingStatus,
        billingExpiresAt: created.billingExpiresAt,
        seasonsCount: created.seasons.length,
        stagesCount: created.stages.length,
        playersCount: created.playersCount,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt
      };

      setMyLeagues((prev) => [summary, ...prev]);
      if (created.visibility === "PUBLIC") {
        setLeagues((prev) => [summary, ...prev]);
      }

      setCreateSuccessSlug(created.slug);
      setLeagueName("");
      setLeagueSlug("");
      setDescription("");
      setLogoUrl("");
      setShowCreateForm(false);

      const balRes = await fetch(`${getApiBaseUrl()}/wallet/balance`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        cache: "no-store"
      }).catch(() => null);
      if (balRes?.ok) {
        const balData = (await balRes.json()) as { balance: number };
        dispatchWalletUpdated(balData.balance);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderLeagueCard = (league: LeagueSummaryView) => (
    <Link
      key={league.id}
      href={`/leagues/${encodeURIComponent(league.slug)}`}
      data-testid={`league-card-${league.slug}`}
      className="group relative flex h-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card shadow-md transition-all hover:-translate-y-0.5 hover:border-amber-400"
    >
      <div>
        {/* Championship Top Header Banner */}
        <div className="relative h-20 w-full overflow-hidden bg-[linear-gradient(135deg,#0B3B60_0%,#152847_52%,#3A240B_100%)]">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_20%,rgba(255,159,28,0.28),transparent_55%)]" />
          <div className="absolute right-3 top-3">
            <Badge
              variant="outline"
              className="border-white/25 bg-black/35 text-[11px] font-semibold text-white"
            >
              {league.visibility === "PUBLIC"
                ? t("visibilityPublic")
                : t("visibilityPrivate")}
            </Badge>
          </div>
        </div>

        {/* Overlapping League Emblem */}
        <div className="relative z-10 -mt-7 px-5">
          <ClubShieldCrest
            name={league.name}
            logoUrl={league.logoUrl}
            size="md"
            className="border-amber-300/80"
          />
        </div>

        <div className="space-y-3 px-5 pb-4 pt-3">
          <div>
            <h3 className="font-heading line-clamp-1 text-lg font-bold text-foreground transition-colors group-hover:text-primary">
              {league.name}
            </h3>
            <p className="truncate font-mono text-[11px] text-muted-foreground">
              /{league.slug}
            </p>
          </div>

          {league.description ? (
            <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
              {league.description}
            </p>
          ) : null}

          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="rounded-xl border border-border bg-muted px-2.5 py-2 text-center">
              <p className="font-display text-lg font-extrabold leading-none tabular-nums text-foreground">
                {league.seasonsCount}
              </p>
              <p className="mt-1 flex items-center justify-center gap-1 text-[10px] font-medium text-muted-foreground">
                <Calendar className="h-3 w-3 text-brand-lime [.light_&]:text-brand-lime-ink" />
                <span className="truncate">
                  {t("seasonsCount", { count: league.seasonsCount })}
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted px-2.5 py-2 text-center">
              <p className="font-display text-lg font-extrabold leading-none tabular-nums text-amber-400">
                {league.stagesCount}
              </p>
              <p className="mt-1 flex items-center justify-center gap-1 text-[10px] font-medium text-muted-foreground">
                <Trophy className="h-3 w-3 text-amber-400" />
                <span className="truncate">
                  {t("stagesCount", { count: league.stagesCount })}
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted px-2.5 py-2 text-center">
              <p className="font-display text-lg font-extrabold leading-none tabular-nums text-emerald-400">
                {league.playersCount}
              </p>
              <p className="mt-1 flex items-center justify-center gap-1 text-[10px] font-medium text-muted-foreground">
                <Users className="h-3 w-3 text-emerald-400" />
                <span className="truncate">
                  {t("playersCount", { count: league.playersCount })}
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="px-5 pb-5">
        <span className={tactileButtonClasses("blue", "sm", "w-full")}>
          <span>{t("openLeagueCta")}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );

  return (
    <div className="space-y-8">
      <Card className="relative overflow-hidden p-6 sm:p-8">
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-lime [.light_&]:text-brand-lime-ink">
              {t("eyebrow")}
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
              {t("title")}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              {t("subtitle")}
            </p>
          </div>

          {canShowCreate ? (
            <TactileButton
              type="button"
              tone={showCreateForm ? "slate" : "blue"}
              onClick={() => setShowCreateForm((prev) => !prev)}
              data-testid="toggle-create-league-btn"
              className="gap-2"
            >
              {showCreateForm ? (
                <>
                  <X className="h-4 w-4" />
                  <span>{t("closeCreate")}</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span>{t("createCta")}</span>
                </>
              )}
            </TactileButton>
          ) : null}
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="mt-6 flex flex-wrap items-center gap-2"
        >
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={nameFilter}
              onChange={(e) => setNameFilter(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="pl-9"
              data-testid="leagues-search-input"
            />
          </div>
          <Button type="submit" disabled={isSearching}>
            {t("searchButton")}
          </Button>
          {nameFilter ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => void handleClearSearch()}
            >
              {t("clearFilters")}
            </Button>
          ) : null}
        </form>
      </Card>

      {createSuccessSlug ? (
        <Card
          className="border-emerald-500/50 bg-card p-4 flex flex-wrap items-center justify-between gap-3"
          data-testid="league-created-banner"
        >
          <p className="text-sm font-medium text-emerald-300">
            {t("createdSuccess")}
          </p>
          <Link
            href={`/leagues/${encodeURIComponent(createSuccessSlug)}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            /{createSuccessSlug}
          </Link>
        </Card>
      ) : null}

      {showCreateForm ? (
        <Card className="p-6" data-testid="create-league-form-card">
          <div className="mb-4 space-y-1">
            <h2 className="font-semibold text-foreground text-xl">
              {t("createTitle")}
            </h2>
            <p className="text-muted-foreground text-sm">
              {t("createSubtitle")}
            </p>
            <div className="inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">
              <Coins className="h-3.5 w-3.5" />
              <span>{t("costNotice", { coins: LEAGUE_MONTHLY_COIN_COST })}</span>
            </div>
          </div>

          {insufficientCoins ? (
            <div
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
              data-testid="league-insufficient-coins-banner"
            >
              <span>{t("insufficientCoins")}</span>
              <Link
                href="/wallet"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                {t("goToWallet")}
              </Link>
            </div>
          ) : null}

          {createError ? (
            <div className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              {createError}
            </div>
          ) : null}

          <form onSubmit={handleCreateLeague} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="text-xs font-medium">{t("nameLabel")}</span>
                <Input
                  required
                  minLength={2}
                  maxLength={120}
                  value={leagueName}
                  onChange={(e) => setLeagueName(e.target.value)}
                  placeholder={t("namePlaceholder")}
                  data-testid="create-league-name-input"
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs font-medium">{t("slugLabel")}</span>
                <Input
                  value={leagueSlug}
                  onChange={(e) => setLeagueSlug(e.target.value)}
                  placeholder={t("slugPlaceholder")}
                  pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
                  data-testid="create-league-slug-input"
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs font-medium">
                  {t("visibilityLabel")}
                </span>
                <select
                  value={visibility}
                  onChange={(e) =>
                    setVisibility(e.target.value as LeagueVisibility)
                  }
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                  data-testid="create-league-visibility-select"
                >
                  <option value="PUBLIC">{t("visibilityPublic")}</option>
                  <option value="PRIVATE">{t("visibilityPrivate")}</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-xs font-medium">
                  {t("initialSeasonLabel")}
                </span>
                <Input
                  required
                  value={initialSeasonName}
                  onChange={(e) => setInitialSeasonName(e.target.value)}
                  data-testid="create-league-season-input"
                />
              </label>
            </div>

            <div className="space-y-1">
              <span className="text-xs font-medium">{t("logoLabel")}</span>
              <div className="flex flex-wrap items-center gap-3">
                <Input
                  type="url"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 min-w-[200px]"
                />
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-input bg-background px-3 py-2 text-xs font-medium hover:bg-accent">
                  <Upload className="h-3.5 w-3.5" />
                  <span>
                    {isUploadingLogo ? t("uploadingLogo") : t("uploadLogo")}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => void handleLogoFileChange(e)}
                    className="sr-only"
                    disabled={isUploadingLogo}
                  />
                </label>
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium">
                {t("descriptionLabel")}
              </span>
              <textarea
                rows={3}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("descriptionPlaceholder")}
                className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              />
            </label>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowCreateForm(false)}
              >
                {t("closeCreate")}
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                data-testid="create-league-submit-btn"
              >
                {isSubmitting ? t("creating") : t("createSubmit")}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {myLeagues.length > 0 ? (
        <section className="space-y-4" data-testid="my-leagues-section">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
            <h2 className="font-semibold text-foreground text-xl">
              {t("myLeaguesTitle")}
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {myLeagues.map(renderLeagueCard)}
          </div>
        </section>
      ) : null}

      <section className="space-y-4" data-testid="public-leagues-section">
        <h2 className="font-semibold text-foreground text-xl">
          {t("publicLeaguesTitle")}
        </h2>
        {leagues.length === 0 ? (
          <Card className="flex flex-col items-center border-dashed p-8 text-center">
            <MascotLottie variant="emptyTable" alt={t("publicLeaguesTitle")} className="mb-3 h-24 w-24" />
            <p className="text-sm text-muted-foreground">{t("emptyPublic")}</p>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {leagues.map(renderLeagueCard)}
          </div>
        )}
      </section>
    </div>
  );
}
