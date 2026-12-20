"use client";

import React, { useCallback, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, Plus, Search, Tag, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { EventCarousel } from "@/components/events/event-carousel";
import {
  getEventTagLabel,
  type EventRecordView,
  type EventsMarketplaceData,
  type EventTagItem
} from "@/components/events/event-types";
import { MascotLottie } from "@/components/shared/mascot-lottie";
import {
  TactileButton,
  tactileButtonClasses
} from "@/components/shared/tactile-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";

export type { EventRecordView, EventsMarketplaceData, EventTagItem };

type EventsMarketplaceClientProps = {
  initialMarketplace: EventsMarketplaceData;
  availableTags: EventTagItem[];
};

export const EventsMarketplaceClient: React.FC<
  EventsMarketplaceClientProps
> = ({ initialMarketplace, availableTags }) => {
  const t = useTranslations("events");
  const locale = useLocale();

  const [marketplace, setMarketplace] =
    useState<EventsMarketplaceData>(initialMarketplace);
  const [nameFilter, setNameFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [isTagsOpen, setIsTagsOpen] = useState(false);
  const [hasActiveFilter, setHasActiveFilter] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const runSearch = useCallback(
    async (nextName: string, nextLocation: string, nextTags: string[]) => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        if (nextName.trim()) params.set("name", nextName.trim());
        if (nextLocation.trim()) params.set("location", nextLocation.trim());
        if (nextTags.length > 0) params.set("tags", nextTags.join(","));

        const query = params.toString();
        const res = await fetch(
          `${getApiBaseUrl()}/events/marketplace${query ? `?${query}` : ""}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;

        const data = (await res.json()) as EventsMarketplaceData;
        setMarketplace({
          promoted: data.promoted ?? [],
          upcoming: data.upcoming ?? [],
          ongoing: data.ongoing ?? [],
          finished: data.finished ?? []
        });
        setHasActiveFilter(
          Boolean(
            nextName.trim() || nextLocation.trim() || nextTags.length > 0
          )
        );
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSearch(nameFilter, locationFilter, selectedTags);
  };

  const handleToggleTag = async (slug: string) => {
    const nextTags = selectedTags.includes(slug)
      ? selectedTags.filter((item) => item !== slug)
      : [...selectedTags, slug];
    setSelectedTags(nextTags);
    await runSearch(nameFilter, locationFilter, nextTags);
  };

  const handleClear = async () => {
    setNameFilter("");
    setLocationFilter("");
    setSelectedTags([]);
    await runSearch("", "", []);
  };

  const totalResults =
    marketplace.promoted.length +
    marketplace.upcoming.length +
    marketplace.ongoing.length +
    marketplace.finished.length;

  return (
    <div className="space-y-10">
      <Card className="relative overflow-hidden p-6 sm:p-8">
        <div className="relative z-10">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-lime [.light_&]:text-brand-lime-ink">
                {t("eyebrow")}
              </p>
              <div className="mt-2 flex items-center gap-2.5">
                <h1 className="text-3xl font-bold tracking-tight text-foreground">
                  {t("title")}
                </h1>
                <Badge variant="secondary" className="tabular-nums">
                  {totalResults}
                </Badge>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                {t("description")}
              </p>
            </div>
            <Link
              href="/events/create"
              className={tactileButtonClasses("blue", "default", "gap-2")}
            >
              <Plus className="h-4 w-4" />
              <span>{t("createCta")}</span>
            </Link>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-[200px] flex-1">
                <Input
                  value={nameFilter}
                  onChange={(e) => setNameFilter(e.target.value)}
                  placeholder={t("namePlaceholder")}
                  data-testid="events-name-input"
                />
              </div>
              <div className="min-w-[200px] flex-1">
                <Input
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                  placeholder={t("filterByCity")}
                  data-testid="events-location-input"
                />
              </div>
              <TactileButton type="submit" tone="blue" disabled={isLoading} className="gap-2">
                <Search className="h-4 w-4" />
                <span>{t("searchButton")}</span>
              </TactileButton>
              {hasActiveFilter ? (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={isLoading}
                  onClick={handleClear}
                  className="gap-1.5"
                >
                  <X className="h-4 w-4" />
                  <span>{t("clearFilters")}</span>
                </Button>
              ) : null}
            </div>

            {availableTags.length > 0 ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setIsTagsOpen((prev) => !prev)}
                  aria-expanded={isTagsOpen}
                  data-testid="events-tags-toggle"
                  className="inline-flex items-center gap-1.5 rounded-md py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Tag className="h-3.5 w-3.5 text-brand-lime [.light_&]:text-brand-lime-ink" />
                  <span>{t("tagsFilterLabel")}</span>
                  {selectedTags.length > 0 ? (
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary/15 px-1.5 text-[10px] font-semibold text-primary">
                      {selectedTags.length}
                    </span>
                  ) : null}
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 transition-transform duration-200",
                      isTagsOpen && "rotate-180"
                    )}
                  />
                </button>
                {isTagsOpen ? (
                  <div className="flex flex-wrap gap-2">
                    {availableTags.map((tag) => {
                      const isSelected = selectedTags.includes(tag.slug);
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          disabled={isLoading}
                          onClick={() => void handleToggleTag(tag.slug)}
                          data-testid={`events-tag-filter-${tag.slug}`}
                          aria-pressed={isSelected}
                          className={cn(
                            "inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground"
                          )}
                        >
                          {getEventTagLabel(tag, locale)}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}
          </form>
        </div>
      </Card>

      {hasActiveFilter && totalResults === 0 ? (
        <Card className="flex flex-col items-center border-dashed p-8 text-center">
          <MascotLottie variant="emptyTable" alt={t("title")} className="mb-3 h-24 w-24" />
          <p className="text-sm text-muted-foreground">{t("emptyState")}</p>
        </Card>
      ) : (
        <div className="space-y-10">
          <EventCarousel
            title={t("sections.promoted")}
            subtitle={t("sections.promotedSubtitle")}
            items={marketplace.promoted}
            rows={1}
            locale={locale}
            emptyLabel={t("sections.emptySection")}
            sectionTestId="events-section-promoted"
          />

          <EventCarousel
            title={t("sections.upcoming")}
            items={marketplace.upcoming}
            rows={1}
            locale={locale}
            emptyLabel={t("sections.emptySection")}
            sectionTestId="events-section-upcoming"
          />

          <EventCarousel
            title={t("sections.ongoing")}
            items={marketplace.ongoing}
            rows={1}
            locale={locale}
            emptyLabel={t("sections.emptySection")}
            sectionTestId="events-section-ongoing"
          />

          <EventCarousel
            title={t("sections.finished")}
            items={marketplace.finished}
            rows={1}
            locale={locale}
            emptyLabel={t("sections.emptySection")}
            sectionTestId="events-section-finished"
          />
        </div>
      )}
    </div>
  );
};
