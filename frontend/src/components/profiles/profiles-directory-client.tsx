"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  MapPin,
  Search,
  Trophy,
  Users,
  X
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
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
      <div>
        <p className="font-semibold text-primary text-xs uppercase tracking-[0.2em]">
          {t("eyebrow")}
        </p>
        <h1 className="mt-2 font-bold text-foreground text-3xl tracking-tight sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground leading-relaxed">
          {t("description")}
        </p>
      </div>

      {/* Search Bar */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => {
                setHasInteracted(true);
                setPage(1);
                setQuery(e.target.value);
              }}
              placeholder={t("searchPlaceholder")}
              className="pr-20 pl-10"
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
                className="absolute top-1/2 right-3 inline-flex -translate-y-1/2 items-center gap-1 text-muted-foreground text-xs hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
                <span>{t("clearSearch")}</span>
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-2 text-muted-foreground text-sm">
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span data-testid="profiles-directory-count">
              {t("resultsCount", { count: total })}
            </span>
          </div>
        </div>
      </Card>

      {/* Directory Grid */}
      {items.length === 0 ? (
        <Card className="p-10 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted/40 text-muted-foreground">
            <Users className="h-7 w-7" />
          </div>
          <h2 className="font-semibold text-foreground text-lg">
            {t("emptyTitle")}
          </h2>
          <p className="mt-1 text-muted-foreground text-sm">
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

            return (
              <Card
                key={player.username}
                data-testid={`profile-card-${player.username}`}
                className="flex flex-col justify-between gap-4 p-5 transition-colors hover:border-primary/40"
              >
                <div className="space-y-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-primary/20 bg-primary/15 font-bold text-primary text-xl">
                      {player.avatarUrl ? (
                        <img
                          src={player.avatarUrl}
                          alt={displayName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        displayName.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate font-bold text-foreground text-base">
                        {displayName}
                      </h2>
                      <p className="truncate font-medium text-primary text-xs">
                        @{player.username}
                      </p>
                      {location && (
                        <p className="mt-0.5 flex items-center gap-1 truncate text-muted-foreground text-xs">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{location}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Specs badges */}
                  <div className="flex flex-wrap gap-1.5">
                    {player.category ? (
                      <Badge variant="default" className="text-xs">
                        {player.category}
                      </Badge>
                    ) : null}
                    {player.gripStyle ? (
                      <Badge variant="secondary" className="text-xs">
                        {tEnums(`gripStyle.${player.gripStyle}`)}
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

                  {/* Rating pills / Casual badge */}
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
                          <Badge key={idx} variant="success" className="text-xs">
                            {systemLabel}: {rating.points} pts
                          </Badge>
                        );
                      })
                    )}
                  </div>

                  {/* Top result highlight */}
                  {player.topResult ? (
                    <p className="flex items-start gap-1.5 rounded-lg bg-muted/30 px-2.5 py-2 text-muted-foreground text-xs">
                      <Trophy className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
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
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "w-full gap-1.5"
                  )}
                >
                  <span>{t("viewProfile")}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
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
