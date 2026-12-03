"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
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
      className="group block rounded-xl border border-border bg-card/80 p-5 transition-all hover:border-primary/40 hover:bg-card"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {league.logoUrl ? (
            <img
              src={league.logoUrl}
              alt={league.name}
              className="h-11 w-11 shrink-0 rounded-lg border border-border object-cover"
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
              <Trophy className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0">
            <h3 className="truncate font-semibold text-foreground text-base group-hover:text-primary">
              {league.name}
            </h3>
            <p className="truncate text-xs text-muted-foreground">
              /{league.slug}
            </p>
          </div>
        </div>

        <Badge variant={league.visibility === "PUBLIC" ? "secondary" : "outline"}>
          {league.visibility === "PUBLIC"
            ? t("visibilityPublic")
            : t("visibilityPrivate")}
        </Badge>
      </div>

      {league.description ? (
        <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">
          {league.description}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Calendar className="h-3.5 w-3.5 text-primary/80" />
          {t("seasonsCount", { count: league.seasonsCount })}
        </span>
        <span className="inline-flex items-center gap-1">
          <Trophy className="h-3.5 w-3.5 text-primary/80" />
          {t("stagesCount", { count: league.stagesCount })}
        </span>
        <span className="inline-flex items-center gap-1">
          <Users className="h-3.5 w-3.5 text-primary/80" />
          {t("playersCount", { count: league.playersCount })}
        </span>
      </div>
    </Link>
  );

  return (
    <div className="space-y-8">
      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="font-semibold text-primary text-xs uppercase tracking-[0.2em]">
              {t("eyebrow")}
            </p>
            <h1 className="mt-2 font-bold text-foreground text-3xl tracking-tight">
              {t("title")}
            </h1>
            <p className="mt-2 text-muted-foreground text-sm sm:text-base">
              {t("subtitle")}
            </p>
          </div>

          {canShowCreate ? (
            <Button
              type="button"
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
            </Button>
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
          className="border-emerald-500/40 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-3"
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
            <Shield className="h-4 w-4 text-primary" />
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
          <Card className="p-8 text-center text-sm text-muted-foreground">
            {t("emptyPublic")}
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
