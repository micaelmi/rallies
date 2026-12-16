"use client";

import React from "react";
import { m, useReducedMotion } from "framer-motion";
import { Volume2 } from "lucide-react";
import { ThreeStarBallIcon } from "@/components/shared/sport-svgs";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { BestOfSets, ScoringSide } from "./scoreboard-utils";

export function ScoreboardNetDivider() {
  return (
    <div
      aria-hidden="true"
      className="flex items-center justify-center md:flex-col"
    >
      {/* Mobile horizontal net */}
      <div className="relative flex h-4 w-full items-center md:hidden">
        <span className="h-3.5 w-1.5 rounded-sm bg-white shadow" />
        <div
          className="h-2.5 flex-1 border-y border-white/70"
          style={{
            backgroundImage:
              "repeating-linear-gradient(90deg, rgba(255,255,255,0.45) 0 2px, transparent 2px 7px), repeating-linear-gradient(0deg, rgba(255,255,255,0.35) 0 2px, transparent 2px 5px)"
          }}
        />
        <span className="h-3.5 w-1.5 rounded-sm bg-white shadow" />
      </div>

      {/* Desktop vertical net */}
      <div className="relative hidden h-full min-h-[260px] w-4 flex-col items-center md:flex">
        <span className="h-2 w-4 rounded-sm bg-white shadow" />
        <div
          className="w-3 flex-1 border-x border-white/70"
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, rgba(255,255,255,0.45) 0 2px, transparent 2px 7px), repeating-linear-gradient(90deg, rgba(255,255,255,0.35) 0 2px, transparent 2px 5px)"
          }}
        />
        <span className="h-2 w-4 rounded-sm bg-white shadow" />
      </div>
    </div>
  );
}

type ScoreboardCourtHalfProps = {
  side: ScoringSide;
  label: string;
  points: number;
  sets: number;
  bestOf: BestOfSets;
  isServing: boolean;
  totalPoints: number;
  isDeuceMode: boolean;
  serveLabel: string;
  serveLayoutId: string;
  interactive?: boolean;
  zoneAriaLabel?: string;
  zoneTestId?: string;
  scoreTestId?: string;
  setsTestId?: string;
  serveBadgeTestId?: string;
  topLeftEyebrow?: string;
  bottomLeftText?: string;
  bottomRightContent?: React.ReactNode;
  scoreTextClassName?: string;
  minHeightClassName?: string;
  onClick?: () => void;
  onPointerDown?: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp?: (event: React.PointerEvent<HTMLDivElement>) => void;
  onKeyDown?: (event: React.KeyboardEvent<HTMLDivElement>) => void;
};

export function ScoreboardCourtHalf({
  side,
  label,
  points,
  sets,
  bestOf,
  isServing,
  totalPoints,
  isDeuceMode,
  serveLabel,
  serveLayoutId,
  interactive = false,
  zoneAriaLabel,
  zoneTestId,
  scoreTestId,
  setsTestId,
  serveBadgeTestId,
  topLeftEyebrow,
  bottomLeftText,
  bottomRightContent,
  scoreTextClassName = "text-7xl sm:text-9xl",
  minHeightClassName = "min-h-[260px] sm:min-h-[340px]",
  onClick,
  onPointerDown,
  onPointerUp,
  onKeyDown
}: ScoreboardCourtHalfProps) {
  const prefersReducedMotion = useReducedMotion();
  const winsNeeded = Math.floor(bestOf / 2) + 1;
  const serveTotal = isDeuceMode ? 1 : 2;
  const servesRemaining = isDeuceMode ? 1 : totalPoints % 2 === 0 ? 2 : 1;

  const surfaceTheme =
    side === "A"
      ? "border-white/80 bg-gradient-to-br from-[#0B3B60] via-[#09304F] to-[#072540]"
      : "border-white/80 bg-gradient-to-br from-[#6B1420] via-[#531018] to-[#3D0A11]";

  return (
    <div
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={zoneAriaLabel}
      data-testid={zoneTestId}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className={cn(
        "relative flex select-none flex-col justify-between overflow-hidden rounded-2xl border-2 p-5 text-white shadow-xl transition-transform sm:p-6",
        interactive && "cursor-pointer active:scale-[0.99]",
        minHeightClassName,
        surfaceTheme
      )}
    >
      {/* Subtle table centerline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/15"
      />

      {/* Header: Player/Team + Sliding Serve Pill + Set Pips */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="min-w-0">
          {topLeftEyebrow ? (
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/65">
              {topLeftEyebrow}
            </p>
          ) : null}
          <h2 className="mt-0.5 truncate text-xl font-bold text-white sm:text-2xl">
            {label}
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isServing ? (
            <m.div
              layoutId={prefersReducedMotion ? undefined : serveLayoutId}
              transition={{ type: "spring", stiffness: 450, damping: 32 }}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-2.5 py-1 text-xs font-bold text-slate-950 shadow-md"
              data-testid={serveBadgeTestId}
            >
              <Volume2 className="h-3 w-3" />
              <span>{serveLabel}</span>
              <span className="inline-flex items-center gap-0.5">
                {Array.from({ length: serveTotal }).map((_, idx) => {
                  const activePip = idx < servesRemaining;
                  return (
                    <ThreeStarBallIcon
                      key={idx}
                      className={cn(
                        "h-2.5 w-2.5",
                        activePip ? "text-[#FF9F1C]" : "text-slate-950/25"
                      )}
                    />
                  );
                })}
              </span>
            </m.div>
          ) : null}

          <div className="flex items-center gap-1.5">
            {winsNeeded > 1 ? (
              <div
                aria-hidden="true"
                className="hidden items-center gap-1 rounded-full border border-white/20 bg-black/25 px-2 py-1 sm:flex"
              >
                {Array.from({ length: winsNeeded }).map((_, idx) => (
                  <span
                    key={idx}
                    className={cn(
                      "h-2.5 w-2.5 rounded-full border transition-colors",
                      idx < sets
                        ? "border-amber-200 bg-[#FF9F1C] shadow-[0_0_8px_rgba(255,159,28,0.8)]"
                        : "border-white/40 bg-white/10"
                    )}
                  />
                ))}
              </div>
            ) : null}

            <Badge
              variant="outline"
              className="font-display border-white/40 bg-black/25 px-2.5 py-0.5 text-lg font-extrabold text-white tabular-nums"
              data-testid={setsTestId}
            >
              {sets}
            </Badge>
          </div>
        </div>
      </div>

      {/* Animated Broadcast Score Numeral */}
      <div className="relative z-10 my-4 flex items-center justify-center overflow-hidden py-2">
        <m.span
          key={points}
          initial={
            prefersReducedMotion ? false : { y: 14, opacity: 0.35, scale: 0.92 }
          }
          animate={{ y: 0, opacity: 1, scale: 1 }}
          transition={{ type: "spring", stiffness: 520, damping: 28 }}
          className={cn(
            "font-display font-extrabold leading-none tracking-tight text-white tabular-nums drop-shadow-md",
            scoreTextClassName
          )}
          data-testid={scoreTestId}
        >
          {points}
        </m.span>
      </div>

      {/* Footer */}
      <div className="relative z-10 flex items-center justify-between text-xs text-white/75">
        <span>{bottomLeftText}</span>
        {bottomRightContent ? <span>{bottomRightContent}</span> : null}
      </div>
    </div>
  );
}
