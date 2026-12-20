"use client";

import { ArrowRight, Calendar, MapPin, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  getEventTagLabel,
  isEventActivelyBoosted,
  type EventRecordView,
  type EventTagItem
} from "@/components/events/event-types";
import { PaddleIcon, ThreeStarBallIcon } from "@/components/shared/sport-svgs";
import { tactileButtonClasses } from "@/components/shared/tactile-button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatLocaleDate } from "@/lib/date-format";
import { cn } from "@/lib/utils";

export type EventPassCardItem = Pick<
  EventRecordView,
  "id" | "title" | "city" | "state" | "country" | "startAt" | "isBoosted"
> &
  Partial<
    Pick<
      EventRecordView,
      "endAt" | "imageUrl" | "description" | "tags" | "status" | "boostedUntil"
    >
  >;

function getEventTagTone(tag: EventTagItem): string {
  const slug = tag.slug.toLowerCase();
  if (
    slug.includes("prize") ||
    slug.includes("premi") ||
    slug.includes("award")
  ) {
    return "border-amber-400/40 bg-amber-500/15 text-amber-700 dark:text-amber-300";
  }
  if (slug.includes("official") || slug.includes("oficial")) {
    return "border-rose-400/40 bg-rose-500/15 text-rose-700 dark:text-rose-300";
  }
  if (
    slug.includes("free") ||
    slug.includes("grat") ||
    slug.includes("watch") ||
    slug.includes("assist")
  ) {
    return "border-emerald-400/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
  }
  return "border-blue-400/40 bg-blue-500/15 text-blue-700 dark:text-blue-300";
}

function getDateStampParts(
  startIso: string,
  endIso: string | undefined,
  locale: string
): { days: string; month: string } {
  const start = new Date(startIso);
  const end = endIso ? new Date(endIso) : start;
  const startDay = start.getDate();
  const endDay = end.getDate();
  const sameMonth =
    start.getMonth() === end.getMonth() &&
    start.getFullYear() === end.getFullYear();

  const days =
    sameMonth && endDay !== startDay ? `${startDay}–${endDay}` : `${startDay}`;
  const month = new Intl.DateTimeFormat(
    locale === "pt-BR" ? "pt-BR" : "en-US",
    { month: "short" }
  )
    .format(start)
    .replace(".", "")
    .toUpperCase();

  return { days, month };
}

type EventPassCardProps = {
  event: EventPassCardItem;
  locale: string;
  showStatusBadge?: boolean;
  testId?: string;
  linkTabIndex?: number;
  className?: string;
  hrefOverride?: string;
  ctaLabelOverride?: string;
  isExample?: boolean;
};

export function EventPassCard({
  event,
  locale,
  showStatusBadge = false,
  testId,
  linkTabIndex,
  className,
  hrefOverride,
  ctaLabelOverride,
  isExample = false
}: EventPassCardProps) {
  const tEvents = useTranslations("events");
  const tLanding = useTranslations("landing");

  const stamp = getDateStampParts(event.startAt, event.endAt, locale);
  const locationParts = [event.city, event.state, event.country].filter(Boolean);
  const visibleTags = (event.tags ?? []).slice(0, 3);
  const extraTagCount = Math.max(0, (event.tags ?? []).length - 3);
  const activelyBoosted = isEventActivelyBoosted(event);

  return (
    <Card
      data-testid={testId}
      className={cn(
        "group relative flex h-full cursor-pointer flex-col justify-between overflow-visible rounded-2xl border bg-card shadow-md transition-all hover:-translate-y-0.5 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background",
        activelyBoosted
          ? "border-amber-500/60 hover:border-amber-400"
          : "border-border hover:border-primary/60",
        className
      )}
    >
      <div>
        <div className="relative h-36 w-full overflow-hidden rounded-t-2xl bg-[radial-gradient(circle_at_25%_20%,#164E85_0%,#0F1E36_58%,#4A1021_100%)]">
          {event.imageUrl ? (
            <img
              src={event.imageUrl}
              alt={event.title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="relative flex h-full w-full items-center justify-center">
              <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-black/25 px-4 py-2.5 shadow-lg backdrop-blur-[2px]">
                <PaddleIcon className="h-8 w-8 -rotate-12 text-rose-400" />
                <ThreeStarBallIcon className="h-5 w-5 text-white drop-shadow" />
                <PaddleIcon className="h-8 w-8 rotate-12 text-brand-lime" />
              </div>
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20" />

          <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5 pr-16">
            {isExample ? (
              <Badge className="border-sky-400/50 bg-slate-950/85 text-[11px] font-semibold text-sky-300 backdrop-blur-sm">
                {tLanding("exampleBadge")}
              </Badge>
            ) : null}
            {activelyBoosted ? (
              <Badge className="gap-1 border-amber-300/60 bg-gradient-to-r from-amber-400 to-amber-500 text-[11px] font-bold text-slate-950 shadow-md">
                <Sparkles className="h-3 w-3" />
                <span>{tLanding("eventsPreview.boosted")}</span>
              </Badge>
            ) : null}
            {showStatusBadge && event.status ? (
              <Badge
                variant="secondary"
                className="border border-border bg-card text-[11px]"
              >
                {tEvents(`statuses.${event.status}`)}
              </Badge>
            ) : null}
          </div>
        </div>

        {/* Pinned Tilted Calendar Date Stamp */}
        <div className="pointer-events-none absolute -top-2.5 right-3 z-10 rotate-2 rounded-xl border-2 border-background bg-[#FF9F1C] px-2.5 py-1 text-center text-slate-950 shadow-lg">
          <p className="font-display text-base font-extrabold leading-none tracking-tight tabular-nums">
            {stamp.days}
          </p>
          <p className="font-display text-[10px] font-extrabold uppercase leading-tight tracking-wider">
            {stamp.month}
          </p>
        </div>

        <div className="space-y-2.5 p-4 pt-4">
          <h3 className="line-clamp-2 text-base font-bold leading-snug text-foreground">
            {event.title}
          </h3>

          <div className="space-y-1 text-xs text-muted-foreground">
            <p className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
              <span className="truncate tabular-nums">
                {formatLocaleDate(event.startAt, locale)}
                {event.endAt && event.endAt !== event.startAt
                  ? ` — ${formatLocaleDate(event.endAt, locale)}`
                  : ""}
              </span>
            </p>
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
              <span className="truncate">
                {locationParts.join(", ") || "—"}
              </span>
            </p>
          </div>

          {visibleTags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {visibleTags.map((tag) => (
                <Badge
                  key={tag.id}
                  variant="outline"
                  className={cn(
                    "text-[10px] font-semibold",
                    getEventTagTone(tag)
                  )}
                >
                  {getEventTagLabel(tag, locale)}
                </Badge>
              ))}
              {extraTagCount > 0 ? (
                <Badge variant="outline" className="text-[10px] font-semibold">
                  +{extraTagCount}
                </Badge>
              ) : null}
            </div>
          ) : null}

          {event.description ? (
            <p className="line-clamp-2 text-xs text-muted-foreground">
              {event.description}
            </p>
          ) : null}
        </div>
      </div>

      {/* Ticket Perforation Divider + Cutout Notches + Tactile CTA */}
      <div className="px-4 pb-4 pt-3">
        <div className="relative mb-3 border-t border-dashed border-border">
          <span
            aria-hidden="true"
            className="absolute -left-[25px] -top-2.5 h-5 w-5 rounded-full border-r border-border bg-background"
          />
          <span
            aria-hidden="true"
            className="absolute -right-[25px] -top-2.5 h-5 w-5 rounded-full border-l border-border bg-background"
          />
        </div>
        <Link
          href={hrefOverride ?? `/events/${event.id}`}
          tabIndex={linkTabIndex}
          className="block w-full focus-visible:outline-none after:content-[''] after:absolute after:inset-0 after:z-20 after:rounded-2xl"
        >
          <span
            className={tactileButtonClasses(
              "blue",
              "sm",
              "w-full group-hover:bg-blue-500"
            )}
          >
            <span>{ctaLabelOverride ?? tEvents("viewEvent")}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
      </div>
    </Card>
  );
}
