"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  MapPin,
  Search,
  Trophy,
  X
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { MascotLottie } from "@/components/shared/mascot-lottie";
import {
  PaddleIcon,
  PenholdIcon,
  PlayerFallbackAvatar
} from "@/components/shared/sport-svgs";
import { tactileButtonClasses } from "@/components/shared/tactile-button";
import { getApiBaseUrl } from "@/lib/api/config";
import {
  formatBestResult,
  type PublicProfileDirectoryItem
} from "./profile-types";

type ProfilesDirectoryClientProps = {
  initialItems: PublicProfileDirectoryItem[];
  initialTotal: number;
  initialTotalPages: number;
  initialHadAuth?: boolean;
};

export function ProfilesDirectoryClient({
  initialItems,
  initialTotal,
  initialTotalPages,
  initialHadAuth = false
}: ProfilesDirectoryClientProps) {
  const t = useTranslations("profiles.directory");
  const tEnums = useTranslations("profiles.enums");
  const getToken = useOptionalAuthToken();

  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<PublicProfileDirectoryItem[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [isLoading, setIsLoading] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  useEffect(() => {
    if (initialHadAuth || hasInteracted) {
      return;
    }

    let active = true;
    void (async () => {
      try {
        const token = await getToken();
        if (!token || !active) {
          return;
        }
        const res = await fetch(
          `${getApiBaseUrl()}/profiles?page=1&limit=24&excludeSelf=true`,
          {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store"
          }
        );
        if (!res.ok || !active) return;

        const data = (await res.json()) as {
          items: PublicProfileDirectoryItem[];
          pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
          };
        };
        if (!active) return;

        setItems(data.items ?? []);
        setTotal(data.pagination?.total ?? 0);
        setTotalPages(data.pagination?.totalPages ?? 0);
      } catch {
        // Keep SSR initial list on transient failure
      }
    })();

    return () => {
      active = false;
    };
  }, [getToken, hasInteracted, initialHadAuth]);

  useEffect(() => {
    if (!hasInteracted) {
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const token = await getToken();
        if (!active) return;
        const params = new URLSearchParams({
          page: String(page),
          limit: "24",
          excludeSelf: "true"
        });
        if (query.trim()) {
          params.set("q", query.trim());
        }

        const res = await fetch(
          `${getApiBaseUrl()}/profiles?${params.toString()}`,
          {
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
            cache: "no-store"
          }
        );
        if (!res.ok || !active) return;

        const data = (await res.json()) as {
          items: PublicProfileDirectoryItem[];
          pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
          };
        };
        if (!active) return;

        setItems(data.items ?? []);
        setTotal(data.pagination?.total ?? 0);
        setTotalPages(data.pagination?.totalPages ?? 0);
      } catch {
        // Keep current list on transient failure
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [getToken, hasInteracted, page, query]);

  return (
    <div className="space-y-8">
      <Card className="relative overflow-hidden p-6 sm:p-8">
        <div className="relative z-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-lime [.light_&]:text-brand-lime-ink">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-2 max-w-2xl leading-relaxed text-muted-foreground">
            {t("description")}
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => {
                  setHasInteracted(true);
                  setPage(1);
                  setQuery(e.target.value);
                }}
                placeholder={t("searchPlaceholder")}
                className="pl-10 pr-20"
                data-testid="profiles-directory-search"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setHasInteracted(true);
                    setPage(1);
                    setQuery("");
                  }}
                  className="absolute right-3 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>{t("clearSearch")}</span>
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span data-testid="profiles-directory-count" className="tabular-nums">
                {t("resultsCount", { count: total })}
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* Directory Grid */}
      {items.length === 0 ? (
        <Card className="flex flex-col items-center border-dashed p-10 text-center">
          <MascotLottie variant="emptyTable" alt={t("title")} className="mb-3 h-24 w-24" />
          <h2 className="text-lg font-semibold text-foreground">
            {t("emptyTitle")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("emptyDescription")}
          </p>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((player) => {
            const displayName = player.fullName?.trim() || `@${player.username}`;
            const location = [player.city, player.state, player.country]
              .filter(Boolean)
              .join(", ");
            const isPenhold =
              player.gripStyle &&
              player.gripStyle.toUpperCase().includes("PENHOLD");

            return (
              <Card
                key={player.username}
                data-testid={`profile-card-${player.username}`}
                className="group relative flex cursor-pointer flex-col justify-between gap-4 overflow-hidden border border-border border-t-2 border-t-amber-400/75 bg-card p-5 shadow-md transition-all hover:-translate-y-0.5 hover:border-amber-400/90 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background"
              >
                {/* Gold Corner Category Badge */}
                {player.category ? (
                  <Badge className="absolute right-3 top-3 border-amber-300/60 bg-gradient-to-r from-amber-400 to-amber-500 text-[11px] font-bold text-slate-950 shadow-sm">
                    {player.category}
                  </Badge>
                ) : null}

                <div className="space-y-4">
                  <div className="flex items-center gap-3.5 pr-16">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400/60 bg-background shadow-md">
                      {player.avatarUrl ? (
                        <img
                          src={player.avatarUrl}
                          alt={displayName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <PlayerFallbackAvatar
                          playStyle={player.playStyle}
                          gripStyle={player.gripStyle}
                          seed={player.username}
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-bold text-foreground">
                        {displayName}
                      </h2>
                      <p className="truncate text-xs font-semibold text-sky-400">
                        @{player.username}
                      </p>
                      {location && (
                        <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                          <MapPin className="h-3 w-3 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
                          <span className="truncate">{location}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Specs badges with equipment icons */}
                  <div className="flex flex-wrap gap-1.5">
                    {player.gripStyle ? (
                      <Badge variant="secondary" className="gap-1 text-xs">
                        {isPenhold ? (
                          <PenholdIcon className="h-3.5 w-3.5 text-rose-400" />
                        ) : (
                          <PaddleIcon className="h-3.5 w-3.5 text-rose-400" />
                        )}
                        <span>{tEnums(`gripStyle.${player.gripStyle}`)}</span>
                      </Badge>
                    ) : null}
                    {player.dominantHand ? (
                      <Badge variant="outline" className="text-xs">
                        {tEnums(`dominantHand.${player.dominantHand}`)}
                      </Badge>
                    ) : null}
                    {player.playStyle ? (
                      <Badge variant="outline" className="text-xs">
                        {tEnums(`playStyle.${player.playStyle}`)}
                      </Badge>
                    ) : null}
                  </div>

                  {/* Rating strip */}
                  <div className="flex flex-wrap gap-1.5">
                    {player.hasNoRating ? (
                      <Badge variant="secondary" className="text-xs">
                        {tEnums("noRatingBadge")}
                      </Badge>
                    ) : (
                      player.ratings.map((rating, idx) => {
                        const systemLabel =
                          rating.system === "OTHER" && rating.customSystemName
                            ? rating.customSystemName
                            : tEnums(`ratingSystem.${rating.system}`);
                        return (
                          <Badge
                            key={idx}
                            variant="outline"
                            className="border-amber-400/50 bg-amber-500/15 text-xs font-semibold text-amber-700 dark:text-amber-300"
                          >
                            {systemLabel}:{" "}
                            <span className="font-display ml-1 text-sm font-extrabold tabular-nums">
                              {rating.points}
                            </span>{" "}
                            pts
                          </Badge>
                        );
                      })
                    )}
                  </div>

                  {/* Top result highlight */}
                  {player.topResult ? (
                    <p className="flex items-start gap-1.5 rounded-lg border border-border bg-muted px-2.5 py-2 text-xs text-muted-foreground">
                      <Trophy className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span className="line-clamp-2">
                        {formatBestResult(
                          player.topResult,
                          tEnums(`placement.${player.topResult.placement}`)
                        )}
                      </span>
                    </p>
                  ) : null}
                </div>

                <Link
                  href={`/profiles/${encodeURIComponent(player.username)}`}
                  className="block w-full focus-visible:outline-none after:content-[''] after:absolute after:inset-0 after:z-20 after:rounded-2xl"
                >
                  <span
                    className={tactileButtonClasses(
                      "blue",
                      "sm",
                      "w-full gap-1.5 group-hover:bg-blue-500"
                    )}
                  >
                    <span>{t("viewProfile")}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page <= 1 || isLoading}
            onClick={() => {
              setHasInteracted(true);
              setPage((prev) => Math.max(1, prev - 1));
              window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
            }}
            className="gap-1.5"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t("previousPage")}</span>
          </Button>
          <span className="text-muted-foreground text-xs">
            {t("pageOf", { page, totalPages })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={page >= totalPages || isLoading}
            onClick={() => {
              setHasInteracted(true);
              setPage((prev) => Math.min(totalPages, prev + 1));
              window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
            }}
            className="gap-1.5"
          >
            <span>{t("nextPage")}</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
