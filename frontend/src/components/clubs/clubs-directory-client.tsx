"use client";

import React, { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import {
  MapPin,
  Plus,
  Search,
  Sparkles,
  Users,
  X
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
import type { ClubSummaryView } from "./club-types";
import { CreateClubWizard } from "./create-club-wizard";

export type { ClubSummaryView };

type ClubsDirectoryClientProps = {
  initialClubs: ClubSummaryView[];
};

export const ClubsDirectoryClient: React.FC<ClubsDirectoryClientProps> = ({
  initialClubs
}) => {
  const t = useTranslations("clubs");

  const [clubs, setClubs] = useState<ClubSummaryView[]>(initialClubs);
  const [nameFilter, setNameFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [activeFilters, setActiveFilters] = useState<{
    name: string;
    location: string;
  }>({ name: "", location: "" });
  const [isSearching, setIsSearching] = useState(false);

  const [showCreateForm, setShowCreateForm] = useState(false);

  const runSearch = useCallback(
    async (nextName: string, nextLocation: string) => {
      setIsSearching(true);
      try {
        const params = new URLSearchParams();
        if (nextName.trim()) params.set("name", nextName.trim());
        if (nextLocation.trim()) params.set("location", nextLocation.trim());

        const query = params.toString();
        const response = await fetch(
          `${getApiBaseUrl()}/clubs${query ? `?${query}` : ""}`,
          { cache: "no-store" }
        );
        if (!response.ok) return;

        const data = (await response.json()) as { items: ClubSummaryView[] };
        setClubs(data.items);
        setActiveFilters({
          name: nextName.trim(),
          location: nextLocation.trim()
        });
      } finally {
        setIsSearching(false);
      }
    },
    []
  );

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSearch(nameFilter, locationFilter);
  };

  const handleClearFilters = async () => {
    setNameFilter("");
    setLocationFilter("");
    await runSearch("", "");
  };

  return (
    <div className="space-y-8">
      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap justify-between items-start gap-4">
          <div>
            <p className="font-semibold text-primary text-xs uppercase tracking-[0.2em]">
              {t("eyebrow")}
            </p>
            <h1 className="mt-2 font-bold text-foreground text-3xl tracking-tight">
              {t("discover")}
            </h1>
            <p className="mt-2 text-muted-foreground text-sm">
              {t("description")}
            </p>
          </div>
          <Button
            onClick={() => setShowCreateForm((prev) => !prev)}
            variant={showCreateForm ? "outline" : "default"}
            className="gap-2"
            data-testid="clubs-create-toggle-btn"
          >
            {showCreateForm ? (
              <X className="w-4 h-4" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>
              {showCreateForm ? t("closeCreate") : t("createToggle")}
            </span>
          </Button>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="gap-3 grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] mt-6"
        >
          <Input
            value={nameFilter}
            onChange={(e) => setNameFilter(e.target.value)}
            placeholder={t("searchNamePlaceholder")}
          />
          <Input
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            placeholder={t("searchLocationPlaceholder")}
          />
          <Button type="submit" disabled={isSearching} className="gap-2">
            <Search className="w-4 h-4" />
            <span>{t("searchButton")}</span>
          </Button>
        </form>

        {(activeFilters.name || activeFilters.location) && (
          <div className="flex flex-wrap items-center gap-2 mt-4">
            {activeFilters.name && (
              <Badge variant="secondary">
                {t("activeFilterName")}: {activeFilters.name}
              </Badge>
            )}
            {activeFilters.location && (
              <Badge variant="secondary">
                {t("activeFilterLocation")}: {activeFilters.location}
              </Badge>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearFilters}
            >
              {t("clearFilters")}
            </Button>
          </div>
        )}
      </Card>

      {showCreateForm ? (
        <CreateClubWizard
          onCancel={() => setShowCreateForm(false)}
          onSuccess={async () => {
            setShowCreateForm(false);
            await runSearch(activeFilters.name, activeFilters.location);
          }}
        />
      ) : null}

      {clubs.length === 0 ? (
        <Card className="p-6 text-muted-foreground text-sm">
          {t("emptyState")}
        </Card>
      ) : (
        <div className="gap-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
          {clubs.map((club) => {
            const locationParts = [club.city, club.state, club.country].filter(
              Boolean
            );
            const coverStyle =
              club.backgroundImageUrl
                ? undefined
                : { backgroundColor: club.backgroundColorHex || "#0f172a" };

            return (
              <Card
                key={club.id}
                className={cn(
                  "flex flex-col justify-between overflow-hidden border-border",
                  club.tier === "SUPER" && "border-amber-400/50 shadow-md"
                )}
              >
                <div>
                  <div
                    className="relative h-24 w-full bg-slate-900 bg-cover bg-center"
                    style={coverStyle}
                  >
                    {club.backgroundImageUrl ? (
                      <img
                        src={club.backgroundImageUrl}
                        alt={club.name}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                    {club.tier === "SUPER" ? (
                      <Badge className="absolute right-3 top-3 gap-1 bg-amber-400 text-slate-950">
                        <Sparkles className="h-3 w-3" />
                        {t("tierBadgeSUPER")}
                      </Badge>
                    ) : null}
                  </div>

                  <div className="p-6 pt-0">
                    <div className="relative z-10 -mt-7 flex items-end justify-between gap-2">
                      <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border-2 border-card bg-background shadow-sm">
                        {club.logoUrl ? (
                          <img
                            src={club.logoUrl}
                            alt={club.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="font-bold text-primary text-lg">
                            {club.name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-muted-foreground text-xs pt-8">
                        <Users className="w-3.5 h-3.5" />
                        {club.maxMembers
                          ? t("membersCapacity", {
                              count: club.memberCount,
                              max: club.maxMembers
                            })
                          : t("membersCount", { count: club.memberCount })}
                      </span>
                    </div>

                    <h2 className="mt-4 font-bold text-foreground text-xl">
                      {club.name}
                    </h2>
                    <p className="flex items-center gap-1.5 mt-1 text-muted-foreground text-xs">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>{locationParts.join(", ")}</span>
                    </p>
                    <p className="mt-3 text-muted-foreground text-sm line-clamp-3">
                      {club.description}
                    </p>
                  </div>
                </div>

                <div className="p-6 pt-0">
                  <Link
                    href={`/clubs/${club.id}`}
                    className={cn(
                      buttonVariants({ variant: "outline" }),
                      "w-full"
                    )}
                  >
                    {t("viewDetails")}
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
