"use client";

import React, { useMemo, useState } from "react";
import Autoplay from "embla-carousel-autoplay";
import { useReducedMotion } from "framer-motion";
import {
  Archive,
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  GitMerge,
  MapPin,
  RotateCcw,
  Trash2
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { MascotLottie } from "@/components/shared/mascot-lottie";
import { tactileButtonClasses } from "@/components/shared/tactile-button-styles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi
} from "@/components/ui/carousel";
import { formatLocaleDate } from "@/lib/date-format";
import { cn } from "@/lib/utils";
import type { StandaloneTournamentSummaryView } from "./tournament-types";

type TournamentCarouselProps = {
  title: string;
  subtitle?: string;
  items: StandaloneTournamentSummaryView[];
  locale: string;
  emptyLabel: string;
  sectionTestId: string;
  variant?: "mine" | "public" | "past";
  onDelete?: (item: StandaloneTournamentSummaryView) => void;
  onArchive?: (item: StandaloneTournamentSummaryView) => void;
};

export const TournamentCarousel: React.FC<TournamentCarouselProps> = ({
  title,
  subtitle,
  items,
  locale,
  emptyLabel,
  sectionTestId,
  variant = "public",
  onDelete,
  onArchive
}) => {
  const t = useTranslations("tournaments");
  const shouldReduceMotion = useReducedMotion();
  const [api, setApi] = useState<CarouselApi | undefined>(undefined);

  const plugins = useMemo(() => {
    if (shouldReduceMotion || items.length <= 1) return [];
    return [
      Autoplay({
        delay: 4200,
        stopOnInteraction: false,
        stopOnMouseEnter: true,
        stopOnFocusIn: true
      })
    ];
  }, [items.length, shouldReduceMotion]);

  const showControls = items.length > 1;

  const formatTournamentDateRange = (
    startIso: string,
    endIso: string | null | undefined
  ) => {
    const startLabel = formatLocaleDate(startIso, locale);
    if (!endIso) return startLabel;
    const endLabel = formatLocaleDate(endIso, locale);
    if (endLabel === startLabel) return startLabel;
    return `${startLabel} – ${endLabel}`;
  };

  const bannerGradientClass =
    variant === "mine"
      ? "bg-[linear-gradient(135deg,#0B3B60_0%,#152847_55%,#1D4ED8_100%)]"
      : variant === "past"
        ? "bg-[linear-gradient(135deg,#1E293B_0%,#0F172A_55%,#334155_100%)]"
        : "bg-[linear-gradient(135deg,#0B3B60_0%,#152847_55%,#4A1021_100%)]";

  return (
    <section
      className="space-y-4"
      data-testid={sectionTestId}
      aria-label={title}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-foreground text-2xl tracking-tight">
              {title}
            </h2>
            <Badge variant="secondary" className="text-xs tabular-nums">
              {items.length}
            </Badge>
          </div>
          {subtitle ? (
            <p className="mt-1 text-muted-foreground text-sm">{subtitle}</p>
          ) : null}
        </div>

        {showControls ? (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => api?.scrollPrev()}
              aria-label={t("carouselPrevious")}
              className="h-8 w-8"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => api?.scrollNext()}
              aria-label={t("carouselNext")}
              className="h-8 w-8"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        ) : null}
      </div>

      {items.length === 0 ? (
        <Card className="flex flex-col items-center border-dashed p-8 text-center">
          <MascotLottie
            variant="emptyTable"
            alt={title}
            className="mb-3 h-20 w-20"
          />
          <p className="text-sm text-muted-foreground">{emptyLabel}</p>
        </Card>
      ) : (
        <Carousel
          setApi={setApi}
          opts={{
            align: "start",
            loop: items.length > 2,
            slidesToScroll: 1
          }}
          plugins={plugins}
          className="w-full"
        >
          <CarouselContent className="-ml-5 pb-2 pt-3">
            {items.map((item) => {
              const startDate = new Date(item.startsAt);
              const dayStr = String(startDate.getDate());
              const monthStr = new Intl.DateTimeFormat(
                locale === "pt-BR" ? "pt-BR" : "en-US",
                { month: "short" }
              )
                .format(startDate)
                .replace(".", "")
                .toUpperCase();

              const isMine = variant === "mine";
              const isArchived = item.status === "ARCHIVED";
              const isCompleted = item.status === "COMPLETED";

              return (
                <CarouselItem
                  key={item.id}
                  className="basis-[88%] pl-5 sm:basis-1/2 lg:basis-1/3"
                >
                  <Card
                    data-testid={
                      isMine
                        ? `my-tournament-card-${item.id}`
                        : `tournament-card-${item.id}`
                    }
                    className={cn(
                      "group relative flex h-full w-full cursor-pointer flex-col justify-between overflow-visible rounded-2xl border bg-card shadow-md transition-all hover:-translate-y-0.5 hover:border-primary",
                      isMine ? "border-primary/40" : "border-border",
                      (variant === "past" || isArchived) && "opacity-90"
                    )}
                  >
                    <div>
                      <div
                        className={cn(
                          "relative h-16 w-full overflow-hidden rounded-t-2xl px-4 pt-3",
                          bannerGradientClass
                        )}
                      >
                        <Badge
                          variant="outline"
                          className="border-white/25 bg-black/35 text-[10px] font-semibold text-white"
                        >
                          {t(`statusLabels.${item.status}`)}
                        </Badge>
                      </div>

                      <div
                        className={cn(
                          "pointer-events-none absolute -top-2.5 right-3 z-10 rotate-2 rounded-xl border-2 border-background px-2.5 py-1 text-center shadow-lg",
                          variant === "past" || isArchived
                            ? "bg-slate-600 text-slate-100"
                            : "bg-[#FF9F1C] text-slate-950"
                        )}
                      >
                        <p className="font-display text-base font-extrabold leading-none tabular-nums">
                          {dayStr}
                        </p>
                        <p className="font-display text-[10px] font-extrabold uppercase leading-tight">
                          {monthStr}
                        </p>
                      </div>

                      <div className="space-y-2.5 p-5">
                        <div className="flex items-start gap-3">
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="h-14 w-14 shrink-0 rounded-xl border border-border object-cover"
                            />
                          ) : null}
                          <h3 className="font-heading line-clamp-2 text-lg font-bold text-foreground transition-colors group-hover:text-primary">
                            {item.name}
                          </h3>
                        </div>
                        {!isMine && item.description ? (
                          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                            {item.description}
                          </p>
                        ) : null}
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Calendar className="h-3.5 w-3.5 text-brand-lime [.light_&]:text-brand-lime-ink" />
                            {formatTournamentDateRange(
                              item.startsAt,
                              item.endsAt
                            )}
                          </span>
                          {item.location ? (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-brand-lime [.light_&]:text-brand-lime-ink" />
                              <span className="truncate">{item.location}</span>
                            </span>
                          ) : null}
                        </div>
                        <div className="pt-1">
                          <Badge
                            variant="outline"
                            className="gap-1.5 border-border bg-muted text-xs tabular-nums"
                          >
                            <GitMerge className="h-3 w-3 text-brand-lime [.light_&]:text-brand-lime-ink" />
                            <span>
                              {t("categoriesCount", {
                                count: item.categoriesCount
                              })}
                            </span>
                          </Badge>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 border-t border-dashed border-border px-5 py-4">
                      <Link
                        href={`/tournaments/${encodeURIComponent(item.id)}`}
                        className={tactileButtonClasses(
                          variant === "past" || isArchived ? "slate" : "blue",
                          "sm",
                          "flex-1 after:absolute after:inset-0 after:z-0"
                        )}
                        data-testid={
                          isMine ? `open-tournament-btn-${item.id}` : undefined
                        }
                      >
                        <span>{t("openTournamentCta")}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      {isMine && onArchive ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          title={
                            isArchived
                              ? t("unarchiveTournamentCta")
                              : t("archiveTournamentCta")
                          }
                          aria-label={
                            isArchived
                              ? t("unarchiveTournamentCta")
                              : t("archiveTournamentCta")
                          }
                          onClick={() => onArchive(item)}
                          className="relative z-10 text-muted-foreground hover:text-amber-300"
                          data-testid={`archive-my-tournament-btn-${item.id}`}
                        >
                          {isArchived ? (
                            <RotateCcw className="h-3.5 w-3.5" />
                          ) : (
                            <Archive className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      ) : null}
                      {isMine && onDelete && !isCompleted ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => onDelete(item)}
                          className="relative z-10 text-muted-foreground hover:text-destructive"
                          data-testid={`delete-my-tournament-btn-${item.id}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      ) : null}
                    </div>
                  </Card>
                </CarouselItem>
              );
            })}
          </CarouselContent>
        </Carousel>
      )}
    </section>
  );
};
