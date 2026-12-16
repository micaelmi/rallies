"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Plus,
  Search,
  X
} from "lucide-react";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { MascotLottie } from "@/components/shared/mascot-lottie";
import { TactileButton } from "@/components/shared/tactile-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import { ClubPennantCard } from "./club-pennant-card";
import type {
  ClubSummaryView,
  MyClubMembershipSummaryView,
  MyClubMembershipsResponseView
} from "./club-types";
import { CreateClubWizard } from "./create-club-wizard";

export type { ClubSummaryView };

type ClubsDirectoryClientProps = {
  initialClubs: ClubSummaryView[];
  initialMyClubs?: MyClubMembershipSummaryView[];
};

export const ClubsDirectoryClient: React.FC<ClubsDirectoryClientProps> = ({
  initialClubs,
  initialMyClubs = []
}) => {
  const t = useTranslations("clubs");
  const getToken = useOptionalAuthToken();

  const [clubs, setClubs] = useState<ClubSummaryView[]>(initialClubs);
  const [myClubs, setMyClubs] =
    useState<MyClubMembershipSummaryView[]>(initialMyClubs);
  const [nameFilter, setNameFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [activeFilters, setActiveFilters] = useState<{
    name: string;
    location: string;
  }>({ name: "", location: "" });
  const [isSearching, setIsSearching] = useState(false);

  const [showCreateForm, setShowCreateForm] = useState(false);

  const refreshMyClubs = useCallback(async () => {
    try {
      const token = await getToken();
      const response = await fetch(`${getApiBaseUrl()}/clubs/memberships/me`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        cache: "no-store"
      });
      if (!response.ok) return;
      const payload = (await response.json()) as MyClubMembershipsResponseView;
      if (Array.isArray(payload.items)) {
        setMyClubs(payload.items);
      }
    } catch {
      // Anonymous or unauthenticated visitor
    }
  }, [getToken]);

  useEffect(() => {
    void refreshMyClubs();
  }, [refreshMyClubs]);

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

  const hasActiveFilters = Boolean(activeFilters.name || activeFilters.location);
  const myClubIds = new Set(myClubs.map((club) => club.id));
  const discoverClubs = hasActiveFilters
    ? clubs
    : clubs.filter((club) => !myClubIds.has(club.id));

  return (
    <div className="space-y-10">
      {/* Section 1: My Club / My Clubs */}
      {myClubs.length > 0 ? (
        <section className="space-y-5" data-testid="my-clubs-section">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                {t("myClubsEyebrow")}
              </p>
              <div className="mt-1 flex items-center gap-2.5">
                <h1 className="text-3xl font-bold tracking-tight text-foreground">
                  {t("myClubsTitle", { count: myClubs.length })}
                </h1>
                <Badge variant="default" className="tabular-nums">
                  {myClubs.length}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("myClubsSubtitle")}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {myClubs.map((club) => (
              <ClubPennantCard
                key={club.id}
                club={club}
                primaryCtaLabel={t("openClubCta")}
                showAnnouncementsShortcut
                testId={`my-club-card-${club.slug}`}
              />
            ))}
          </div>
        </section>
      ) : null}

      {/* Section 2: Discover Table Tennis Clubs */}
      <section className="space-y-8" data-testid="discover-clubs-section">
        <Card className="relative overflow-hidden p-6 sm:p-8">
          <div className="relative z-10">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                  {t("eyebrow")}
                </p>
                <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
                  {t("discover")}
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  {t("description")}
                </p>
              </div>
              <TactileButton
                onClick={() => setShowCreateForm((prev) => !prev)}
                tone={showCreateForm ? "slate" : "blue"}
                className="gap-2"
                data-testid="clubs-create-toggle-btn"
              >
                {showCreateForm ? (
                  <X className="h-4 w-4" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>
                  {showCreateForm ? t("closeCreate") : t("createToggle")}
                </span>
              </TactileButton>
            </div>

            <form
              onSubmit={handleSearchSubmit}
              className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_auto]"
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
              <TactileButton type="submit" tone="blue" disabled={isSearching} className="gap-2">
                <Search className="h-4 w-4" />
                <span>{t("searchButton")}</span>
              </TactileButton>
            </form>

            {hasActiveFilters && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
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
          </div>
        </Card>

        {showCreateForm ? (
          <CreateClubWizard
            onCancel={() => setShowCreateForm(false)}
            onSuccess={async () => {
              setShowCreateForm(false);
              await Promise.all([
                refreshMyClubs(),
                runSearch(activeFilters.name, activeFilters.location)
              ]);
            }}
          />
        ) : null}

        {discoverClubs.length === 0 ? (
          <Card className="flex flex-col items-center border-dashed p-8 text-center">
            <MascotLottie variant="emptyTable" alt={t("discover")} className="mb-3 h-24 w-24" />
            <p className="text-sm text-muted-foreground">
              {myClubs.length > 0 && !hasActiveFilters
                ? t("noOtherClubsToDiscover")
                : t("emptyState")}
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {discoverClubs.map((club) => (
              <ClubPennantCard
                key={club.id}
                club={club}
                primaryCtaLabel={t("viewDetails")}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
