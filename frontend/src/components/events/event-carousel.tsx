"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  EventPassCard
} from "@/components/events/event-pass-card";
import type { EventRecordView } from "@/components/events/event-types";
import { MascotLottie } from "@/components/shared/mascot-lottie";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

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
      ? "grid shrink-0 grid-flow-col grid-rows-2 auto-cols-[minmax(285px,330px)] gap-5"
      : "flex shrink-0 gap-5";

  const renderEventCard = (event: EventRecordView, isClone: boolean) => (
    <EventPassCard
      key={isClone ? `clone-${event.id}` : event.id}
      event={event}
      locale={locale}
      showStatusBadge
      linkTabIndex={isClone ? -1 : undefined}
      className={effectiveRows === 1 ? "w-[285px] shrink-0 sm:w-[325px]" : undefined}
    />
  );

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
        <Card className="flex flex-col items-center border-dashed p-8 text-center">
          <MascotLottie variant="emptyTable" alt={title} className="mb-3 h-20 w-20" />
          <p className="text-sm text-muted-foreground">{emptyLabel}</p>
        </Card>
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
          className="flex gap-5 overflow-x-auto pb-2 pt-3 [scrollbar-width:thin]"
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
