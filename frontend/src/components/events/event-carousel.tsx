"use client";

import React, { useMemo, useState } from "react";
import Autoplay from "embla-carousel-autoplay";
import { useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { EventPassCard } from "@/components/events/event-pass-card";
import type { EventRecordView } from "@/components/events/event-types";
import { MascotLottie } from "@/components/shared/mascot-lottie";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi
} from "@/components/ui/carousel";

type EventCarouselProps = {
  title: string;
  subtitle?: string;
  items: EventRecordView[];
  rows?: 1 | 2;
  locale: string;
  emptyLabel: string;
  sectionTestId: string;
};

export const EventCarousel: React.FC<EventCarouselProps> = ({
  title,
  subtitle,
  items,
  locale,
  emptyLabel,
  sectionTestId
}) => {
  const t = useTranslations("events");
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
            {items.map((event) => (
              <CarouselItem
                key={event.id}
                className="basis-[88%] pl-5 sm:basis-1/2 lg:basis-1/3"
              >
                <EventPassCard
                  event={event}
                  locale={locale}
                  showStatusBadge
                  className="h-full w-full"
                />
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>
      )}
    </section>
  );
};
