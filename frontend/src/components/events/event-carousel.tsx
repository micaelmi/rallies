"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, MapPin, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  getEventTagLabel,
  type EventRecordView
} from "@/components/events/event-types";

type EventCarouselProps = {
  title: string;
  subtitle?: string;
  items: EventRecordView[];
  rows?: 1 | 2;
  locale: string;
  emptyLabel: string;
  sectionTestId: string;
};

const AUTO_SCROLL_SPEED_PX_PER_SEC = 34;

const formatDateShort = (iso: string, locale: string): string =>
  new Date(iso).toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric"
  });

export const EventCarousel: React.FC<EventCarouselProps> = ({
  title,
  subtitle,
  items,
  rows = 1,
  locale,
  emptyLabel,
  sectionTestId
}) => {
  const t = useTranslations("events");
  const trackRef = useRef<HTMLDivElement | null>(null);
  const firstSetRef = useRef<HTMLDivElement | null>(null);
  const secondSetRef = useRef<HTMLDivElement | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [hasOverflow, setHasOverflow] = useState(false);
  const touchResumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const smoothScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSmoothScrollingRef = useRef(false);

  const getLoopWidth = useCallback((): number => {
    const first = firstSetRef.current;
    const second = secondSetRef.current;
    if (first && second) {
      const distance = second.offsetLeft - first.offsetLeft;
      if (distance > 0) return distance;
    }
    return first?.offsetWidth ?? 0;
  }, []);

  const measureOverflow = useCallback(() => {
    const el = trackRef.current;
    const first = firstSetRef.current;
    if (!el || !first) {
      setHasOverflow(false);
      return;
    }
    setHasOverflow(first.offsetWidth > el.clientWidth + 8);
  }, []);

  useEffect(() => {
    measureOverflow();
    const el = trackRef.current;
    const first = firstSetRef.current;
    if (!el || !first || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(() => measureOverflow());
    observer.observe(el);
    observer.observe(first);
    return () => observer.disconnect();
  }, [items, rows, measureOverflow]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el || items.length === 0 || isPaused || !hasOverflow) {
      return;
    }

    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    ) {
      return;
    }

    let rafId = 0;
    let lastTimestamp = performance.now();
    let carry = 0;

    const tick = (now: number) => {
      const dtSec = Math.min((now - lastTimestamp) / 1000, 0.1);
      lastTimestamp = now;
      carry += dtSec * AUTO_SCROLL_SPEED_PX_PER_SEC;

      if (carry >= 1 && !isSmoothScrollingRef.current) {
        const delta = Math.floor(carry);
        carry -= delta;
        const loopWidth = getLoopWidth();
        if (loopWidth > 4) {
          el.scrollLeft += delta;
          if (el.scrollLeft >= loopWidth) {
            el.scrollLeft -= loopWidth;
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [items.length, isPaused, hasOverflow, getLoopWidth]);

  useEffect(() => {
    return () => {
      if (touchResumeTimerRef.current) {
        clearTimeout(touchResumeTimerRef.current);
      }
      if (smoothScrollTimerRef.current) {
        clearTimeout(smoothScrollTimerRef.current);
      }
    };
  }, []);

  const normalizeScrollLoop = useCallback(() => {
    const el = trackRef.current;
    if (!el || !hasOverflow || isSmoothScrollingRef.current) return;
    const loopWidth = getLoopWidth();
    if (loopWidth > 4 && el.scrollLeft >= loopWidth) {
      el.scrollLeft -= loopWidth;
    }
  }, [hasOverflow, getLoopWidth]);

  const handleStepScroll = (direction: "prev" | "next") => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(280, Math.floor(el.clientWidth * 0.75));
    const loopWidth = getLoopWidth();
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0 || loopWidth <= 0) return;

    if (smoothScrollTimerRef.current) {
      clearTimeout(smoothScrollTimerRef.current);
    }

    if (direction === "next") {
      if (el.scrollLeft >= loopWidth) {
        el.scrollLeft -= loopWidth;
      }
      isSmoothScrollingRef.current = true;
      el.scrollBy({ left: step, behavior: "smooth" });
    } else {
      if (el.scrollLeft <= 4 && loopWidth <= maxScroll) {
        el.scrollLeft += loopWidth;
      }
      isSmoothScrollingRef.current = true;
      if (el.scrollLeft <= 4) {
        el.scrollTo({ left: maxScroll, behavior: "smooth" });
      } else {
        el.scrollBy({ left: -step, behavior: "smooth" });
      }
    }

    smoothScrollTimerRef.current = setTimeout(() => {
      isSmoothScrollingRef.current = false;
      normalizeScrollLoop();
    }, 450);
  };

  const handleTouchStart = () => {
    if (touchResumeTimerRef.current) {
      clearTimeout(touchResumeTimerRef.current);
      touchResumeTimerRef.current = null;
    }
    setIsPaused(true);
  };

  const handleTouchEnd = () => {
    if (touchResumeTimerRef.current) {
      clearTimeout(touchResumeTimerRef.current);
    }
    touchResumeTimerRef.current = setTimeout(() => {
      setIsPaused(false);
    }, 1500);
  };

  const effectiveRows = rows === 2 && items.length > 1 ? 2 : 1;

  const setLayoutClass =
    effectiveRows === 2
      ? "grid shrink-0 grid-flow-col grid-rows-2 auto-cols-[minmax(285px,330px)] gap-4"
      : "flex shrink-0 gap-4";

  const renderEventCard = (event: EventRecordView, isClone: boolean) => {
    const locationParts = [
      event.city,
      event.state,
      event.country
    ].filter(Boolean);
    const visibleTags = (event.tags ?? []).slice(0, 3);
    const extraTagCount = Math.max(0, (event.tags ?? []).length - 3);

    return (
      <Card
        key={isClone ? `clone-${event.id}` : event.id}
        className={cn(
          "group flex flex-col justify-between overflow-hidden transition-colors",
          effectiveRows === 1
            ? "w-[285px] sm:w-[325px] shrink-0"
            : "h-full",
          event.isBoosted
            ? "border-primary/60 bg-primary/5"
            : "border-border"
        )}
      >
        <div>
          <div className="relative h-36 w-full overflow-hidden bg-gradient-to-br from-primary/20 via-muted to-background">
            {event.imageUrl ? (
              <img
                src={event.imageUrl}
                alt={event.title}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <Calendar className="h-9 w-9 text-primary/40" />
              </div>
            )}

            <div className="absolute inset-x-3 top-3 flex flex-wrap items-center justify-between gap-1.5">
              <Badge
                variant="secondary"
                className="bg-background/90 backdrop-blur-sm"
              >
                {t(`statuses.${event.status}`)}
              </Badge>
              {event.isBoosted ? (
                <Badge variant="default" className="gap-1 shadow-sm">
                  <Sparkles className="h-3 w-3" />
                  <span>{t("promotedBadge")}</span>
                </Badge>
              ) : null}
            </div>
          </div>

          <div className="space-y-2.5 p-5">
            <h3 className="font-bold text-foreground text-lg leading-snug line-clamp-2">
              {event.title}
            </h3>

            <div className="space-y-1 text-muted-foreground text-xs">
              <p className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="truncate">
                  {formatDateShort(event.startAt, locale)} —{" "}
                  {formatDateShort(event.endAt, locale)}
                </span>
              </p>
              <p className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="truncate">
                  {locationParts.join(", ")}
                </span>
              </p>
            </div>

            {visibleTags.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {visibleTags.map((tag) => (
                  <Badge
                    key={tag.id}
                    variant="outline"
                    className="text-[11px] font-medium"
                  >
                    {getEventTagLabel(tag, locale)}
                  </Badge>
                ))}
                {extraTagCount > 0 ? (
                  <Badge variant="outline" className="text-[11px]">
                    +{extraTagCount}
                  </Badge>
                ) : null}
              </div>
            ) : null}

            <p className="text-muted-foreground text-sm line-clamp-2">
              {event.description}
            </p>
          </div>
        </div>

        <div className="px-5 pb-5">
          <Link
            href={`/events/${event.id}`}
            tabIndex={isClone ? -1 : undefined}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "w-full"
            )}
          >
            {t("viewEvent")}
          </Link>
        </div>
      </Card>
    );
  };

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
            <Badge variant="secondary" className="text-xs">
              {items.length}
            </Badge>
          </div>
          {subtitle ? (
            <p className="mt-1 text-muted-foreground text-sm">{subtitle}</p>
          ) : null}
        </div>

        {items.length > 0 && hasOverflow ? (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => handleStepScroll("prev")}
              aria-label={t("carouselPrevious")}
              className="h-8 w-8"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => handleStepScroll("next")}
              aria-label={t("carouselNext")}
              className="h-8 w-8"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        ) : null}
      </div>

      {items.length === 0 ? (
        <Card className="p-6 text-muted-foreground text-sm">{emptyLabel}</Card>
      ) : (
        <div
          ref={trackRef}
          onScroll={normalizeScrollLoop}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocusCapture={() => setIsPaused(true)}
          onBlurCapture={() => setIsPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="flex gap-4 overflow-x-auto pb-2 [scrollbar-width:thin]"
        >
          <div ref={firstSetRef} className={setLayoutClass}>
            {items.map((event) => renderEventCard(event, false))}
          </div>
          {hasOverflow ? (
            <div ref={secondSetRef} aria-hidden="true" className={setLayoutClass}>
              {items.map((event) => renderEventCard(event, true))}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
};
