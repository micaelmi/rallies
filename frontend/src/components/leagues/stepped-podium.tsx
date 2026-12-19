"use client";

import React, { useState } from "react";
import { m, useReducedMotion } from "framer-motion";
import { Award, Crown, Medal, Users } from "lucide-react";
import { PlayerFallbackAvatar } from "@/components/shared/sport-svgs";
import { cn } from "@/lib/utils";

export type SteppedPodiumEntry = {
  id: string;
  displayName: string;
  clubName?: string | null;
  avatarUrl?: string | null;
  partnerDisplayName?: string | null;
  partnerClubName?: string | null;
  partnerAvatarUrl?: string | null;
  partnerNames?: string[];
  pointsLabel?: string | null;
};

export type SteppedPodiumSlot = {
  rank: 1 | 2 | 3;
  placeLabel: string;
  slotTestId?: string;
  entries: SteppedPodiumEntry[];
};

type SteppedPodiumProps = {
  slots: SteppedPodiumSlot[];
  isDoubles?: boolean;
  championLabel: string;
  championsLabel: string;
  partnerPrefix?: string;
  partnersLabel?: string;
};

const PLAY_STYLES = ["OFFENSIVE", "ALLROUND", "DEFENSIVE"] as const;

function getDeterministicPlayStyle(seed: string): string {
  let sum = 0;
  for (let i = 0; i < seed.length; i += 1) {
    sum += seed.charCodeAt(i);
  }
  return PLAY_STYLES[sum % PLAY_STYLES.length] ?? "ALLROUND";
}

function AvatarCircle({
  name,
  avatarUrl,
  seed,
  sizeClass,
  ringClass
}: {
  name: string;
  avatarUrl?: string | null;
  seed: string;
  sizeClass: string;
  ringClass: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(avatarUrl) && !imgFailed;

  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden rounded-full bg-card shadow-md",
        sizeClass,
        ringClass
      )}
    >
      {showImage ? (
        <img
          src={avatarUrl ?? ""}
          alt={name}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <PlayerFallbackAvatar
          seed={seed}
          playStyle={getDeterministicPlayStyle(seed)}
        />
      )}
    </div>
  );
}

function EntryAvatarCluster({
  entry,
  rank,
  compact,
  ringClass
}: {
  entry: SteppedPodiumEntry;
  rank: 1 | 2 | 3;
  compact: boolean;
  ringClass: string;
}) {
  const isPair = Boolean(entry.partnerDisplayName);
  const sizeClass = compact
    ? isPair
      ? "h-10 w-10"
      : "h-11 w-11"
    : rank === 1
      ? isPair
        ? "h-14 w-14 sm:h-16 sm:w-16"
        : "h-16 w-16 sm:h-[72px] sm:w-[72px]"
      : isPair
        ? "h-12 w-12 sm:h-13 sm:w-13"
        : "h-14 w-14";

  if (isPair) {
    return (
      <div className="flex items-center justify-center -space-x-3">
        <AvatarCircle
          name={entry.displayName}
          avatarUrl={entry.avatarUrl}
          seed={`${entry.id}-primary`}
          sizeClass={sizeClass}
          ringClass={ringClass}
        />
        <AvatarCircle
          name={entry.partnerDisplayName ?? entry.displayName}
          avatarUrl={entry.partnerAvatarUrl}
          seed={`${entry.id}-partner`}
          sizeClass={sizeClass}
          ringClass={ringClass}
        />
      </div>
    );
  }

  return (
    <AvatarCircle
      name={entry.displayName}
      avatarUrl={entry.avatarUrl}
      seed={entry.id}
      sizeClass={sizeClass}
      ringClass={ringClass}
    />
  );
}

function formatEntryNames(entry: SteppedPodiumEntry): {
  primaryLine: string;
  secondaryLine: string | null;
} {
  if (entry.partnerDisplayName) {
    return {
      primaryLine: `${entry.displayName} / ${entry.partnerDisplayName}`,
      secondaryLine:
        [entry.clubName, entry.partnerClubName]
          .filter((v): v is string => Boolean(v && v.trim()))
          .join(" · ") || null
    };
  }
  return {
    primaryLine: entry.displayName,
    secondaryLine: entry.clubName ?? null
  };
}

const RANK_CONFIG: Record<
  1 | 2 | 3,
  {
    orderClass: string;
    pedestalMinHeightClass: string;
    borderClass: string;
    surfaceStyle: React.CSSProperties;
    numeralColorClass: string;
    badgeClass: string;
    ringClass: string;
    pointsPillClass: string;
    riserDelay: number;
  }
> = {
  1: {
    orderClass: "order-1 md:order-2",
    pedestalMinHeightClass: "min-h-[168px] md:min-h-[228px]",
    borderClass:
      "border-2 border-[#FFB703] shadow-[0_14px_38px_-14px_rgba(255,183,3,0.45)]",
    surfaceStyle: {
      backgroundImage:
        "linear-gradient(135deg, rgba(255,183,3,0.16) 0%, rgba(255,183,3,0.03) 44%, rgba(255,183,3,0.11) 100%)"
    },
    numeralColorClass: "text-[#FFB703]/20 [.light_&]:text-amber-500/20",
    badgeClass:
      "border-[#FFB703]/60 bg-[#2C2004] text-[#FFD166] [.light_&]:border-amber-500 [.light_&]:bg-amber-100 [.light_&]:text-amber-900",
    ringClass: "ring-2 ring-[#FFB703] ring-offset-2 ring-offset-background",
    pointsPillClass:
      "border-[#FFB703]/45 bg-[#241A04] text-[#FFD166] [.light_&]:border-amber-500 [.light_&]:bg-amber-100 [.light_&]:text-amber-900",
    riserDelay: 0.28
  },
  2: {
    orderClass: "order-2 md:order-1",
    pedestalMinHeightClass: "min-h-[138px] md:min-h-[180px]",
    borderClass:
      "border-2 border-[#94A3B8]/85 shadow-[0_12px_30px_-14px_rgba(148,163,184,0.3)]",
    surfaceStyle: {
      backgroundImage:
        "linear-gradient(180deg, rgba(148,163,184,0.14) 0%, rgba(148,163,184,0.03) 100%)"
    },
    numeralColorClass: "text-[#94A3B8]/20 [.light_&]:text-slate-400/25",
    badgeClass:
      "border-[#94A3B8]/55 bg-[#162033] text-[#E2E8F0] [.light_&]:border-slate-400 [.light_&]:bg-slate-100 [.light_&]:text-slate-800",
    ringClass: "ring-2 ring-[#94A3B8] ring-offset-2 ring-offset-background",
    pointsPillClass:
      "border-[#94A3B8]/40 bg-[#141E30] text-[#E2E8F0] [.light_&]:border-slate-400 [.light_&]:bg-slate-100 [.light_&]:text-slate-800",
    riserDelay: 0.14
  },
  3: {
    orderClass: "order-3 md:order-3",
    pedestalMinHeightClass: "min-h-[120px] md:min-h-[146px]",
    borderClass:
      "border-2 border-[#D97706]/90 shadow-[0_12px_30px_-14px_rgba(217,119,6,0.32)]",
    surfaceStyle: {
      backgroundImage:
        "linear-gradient(180deg, rgba(217,119,6,0.14) 0%, rgba(217,119,6,0.03) 100%)"
    },
    numeralColorClass: "text-[#D97706]/20 [.light_&]:text-orange-500/20",
    badgeClass:
      "border-[#D97706]/60 bg-[#271506] text-[#FBBF24] [.light_&]:border-orange-500 [.light_&]:bg-orange-100 [.light_&]:text-orange-900",
    ringClass: "ring-2 ring-[#D97706] ring-offset-2 ring-offset-background",
    pointsPillClass:
      "border-[#D97706]/40 bg-[#231305] text-[#FBBF24] [.light_&]:border-orange-500 [.light_&]:bg-orange-100 [.light_&]:text-orange-900",
    riserDelay: 0.02
  }
};

export function SteppedPodium({
  slots,
  isDoubles = false,
  championLabel,
  championsLabel,
  partnerPrefix,
  partnersLabel
}: SteppedPodiumProps) {
  const shouldReduceMotion = useReducedMotion();

  if (slots.length === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 gap-4 pt-2 md:grid-cols-3 md:items-end md:gap-4">
      {slots.map((slot) => {
        const cfg = RANK_CONFIG[slot.rank];
        const isTied = slot.entries.length > 1;
        const singleEntry = !isTied ? slot.entries[0] : null;
        const isFirstDoubles =
          slot.rank === 1 &&
          (isDoubles ||
            isTied ||
            slot.entries.some(
              (entry) =>
                Boolean(entry.partnerDisplayName) ||
                (entry.partnerNames?.length ?? 0) > 0
            ));

        const RankIcon =
          slot.rank === 1 ? Crown : slot.rank === 2 ? Medal : Award;

        return (
          <div
            key={slot.rank}
            className={cn("flex flex-col justify-end", cfg.orderClass)}
            data-testid={slot.slotTestId}
          >
            {/* Stage above the pedestal: Champion spotlight + Overlapping Avatars */}
            <m.div
              initial={
                shouldReduceMotion
                  ? false
                  : { opacity: 0, y: 12, scale: 0.9 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : {
                      delay: cfg.riserDelay + 0.18,
                      duration: 0.34,
                      ease: [0.22, 1, 0.36, 1]
                    }
              }
              className="relative z-10 -mb-5 flex flex-col items-center px-2"
            >
              {slot.rank === 1 ? (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-4 left-1/2 h-28 w-44 -translate-x-1/2 rounded-full"
                    style={{
                      background:
                        "radial-gradient(circle, rgba(255,183,3,0.28) 0%, rgba(255,183,3,0.06) 50%, rgba(255,183,3,0) 75%)"
                    }}
                  />
                  <span className="relative mb-2 inline-flex items-center gap-1 rounded-full border border-[#FFB703]/75 bg-[#2A1D04] px-3 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#FFD166] shadow-md [.light_&]:border-amber-500 [.light_&]:bg-amber-100 [.light_&]:text-amber-900">
                    <Crown className="h-3 w-3 text-[#FFB703]" />
                    <span>{isFirstDoubles ? championsLabel : championLabel}</span>
                  </span>
                </>
              ) : null}

              {isTied ? (
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {slot.entries.slice(0, 4).map((entry) => (
                    <EntryAvatarCluster
                      key={entry.id}
                      entry={entry}
                      rank={slot.rank}
                      compact
                      ringClass={cfg.ringClass}
                    />
                  ))}
                </div>
              ) : singleEntry ? (
                <EntryAvatarCluster
                  entry={singleEntry}
                  rank={slot.rank}
                  compact={false}
                  ringClass={cfg.ringClass}
                />
              ) : null}
            </m.div>

            {/* Stepped Pedestal Riser (100% opaque surface) */}
            <m.div
              initial={
                shouldReduceMotion
                  ? false
                  : { scaleY: 0, opacity: 0.35 }
              }
              animate={{ scaleY: 1, opacity: 1 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : {
                      delay: cfg.riserDelay,
                      duration: 0.4,
                      ease: [0.22, 1, 0.36, 1]
                    }
              }
              style={{
                ...cfg.surfaceStyle,
                transformOrigin: "bottom"
              }}
              className={cn(
                "relative flex origin-bottom flex-col justify-between overflow-hidden rounded-t-2xl rounded-b-xl bg-card px-4 pb-4 pt-8 transition-colors",
                cfg.borderClass,
                cfg.pedestalMinHeightClass,
                isTied && slot.rank === 3 && "min-h-[162px] md:min-h-[172px]"
              )}
            >
              {/* Oversized semi-transparent metallic rank numeral inside riser */}
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute select-none font-display font-extrabold leading-none tracking-tighter",
                  isTied
                    ? "top-11 right-3.5 text-[4.5rem] md:text-[5rem]"
                    : "-bottom-3 right-3 text-[6.5rem] md:text-[7.5rem]",
                  cfg.numeralColorClass
                )}
              >
                {slot.rank}
              </span>

              {/* Rank pill + tied count */}
              <div className="relative z-10 flex items-center justify-between gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold",
                    cfg.badgeClass
                  )}
                >
                  <RankIcon className="h-3.5 w-3.5" />
                  <span>{slot.placeLabel}</span>
                </span>
                {isTied ? (
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 font-display text-xs font-extrabold tabular-nums",
                      cfg.badgeClass
                    )}
                  >
                    ×{slot.entries.length}
                  </span>
                ) : null}
              </div>

              {/* Athlete / Pair plaques */}
              <div className="relative z-10 mt-3">
                {isTied ? (
                  <div className="grid grid-cols-2 gap-2">
                    {slot.entries.map((entry) => {
                      const names = formatEntryNames(entry);
                      return (
                        <div
                          key={entry.id}
                          className="min-w-0 rounded-lg border border-border/80 bg-background px-2.5 py-2"
                        >
                          <p
                            className="truncate text-xs font-bold text-foreground sm:text-sm"
                            title={names.primaryLine}
                          >
                            {names.primaryLine}
                          </p>
                          {names.secondaryLine ? (
                            <p
                              className="truncate text-[11px] text-muted-foreground"
                              title={names.secondaryLine}
                            >
                              {names.secondaryLine}
                            </p>
                          ) : null}
                          {!isDoubles &&
                          !entry.partnerDisplayName &&
                          entry.partnerNames &&
                          entry.partnerNames.length > 0 &&
                          partnersLabel ? (
                            <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] text-muted-foreground">
                              <Users className="h-2.5 w-2.5 shrink-0" />
                              <span className="truncate">
                                {entry.partnerNames.join(", ")}
                              </span>
                            </p>
                          ) : null}
                          {entry.pointsLabel ? (
                            <div className="mt-1.5">
                              <span
                                className={cn(
                                  "inline-flex items-center rounded-md border px-1.5 py-0.5 font-display text-xs font-extrabold tabular-nums",
                                  cfg.pointsPillClass
                                )}
                              >
                                {entry.pointsLabel}
                              </span>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : singleEntry ? (
                  <div className="space-y-1.5 text-center md:text-left">
                    {(() => {
                      const names = formatEntryNames(singleEntry);
                      return (
                        <>
                          <p
                            className={cn(
                              "font-bold leading-snug text-foreground",
                              slot.rank === 1
                                ? "text-base sm:text-lg"
                                : "text-sm sm:text-base"
                            )}
                          >
                            {names.primaryLine}
                          </p>
                          {names.secondaryLine ? (
                            <p className="text-xs text-muted-foreground">
                              {names.secondaryLine}
                            </p>
                          ) : null}
                        </>
                      );
                    })()}

                    {singleEntry.partnerNames &&
                    singleEntry.partnerNames.length > 0 &&
                    (singleEntry.partnerDisplayName
                      ? partnerPrefix
                      : partnersLabel) ? (
                      <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground md:justify-start">
                        <Users className="h-3 w-3 shrink-0" />
                        <span className="truncate">
                          {singleEntry.partnerDisplayName && partnerPrefix
                            ? `${partnerPrefix}: ${singleEntry.partnerDisplayName}`
                            : `${partnersLabel}: ${singleEntry.partnerNames.join(", ")}`}
                        </span>
                      </div>
                    ) : null}

                    {singleEntry.pointsLabel ? (
                      <div className="pt-1">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-lg border px-2.5 py-1 font-display text-sm font-extrabold tracking-wide tabular-nums",
                            cfg.pointsPillClass
                          )}
                        >
                          {singleEntry.pointsLabel}
                        </span>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </m.div>
          </div>
        );
      })}
    </div>
  );
}
