"use client";

import { Award, Medal, Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type {
  LeagueCategoryView,
  PodiumGroupView,
  TournamentCategoryEntryStatus
} from "./league-types";

type LeaguePodiumProps = {
  podium: PodiumGroupView[];
  category: LeagueCategoryView | null;
  entryStatus: TournamentCategoryEntryStatus | null;
};

export function LeaguePodium({
  podium,
  category,
  entryStatus
}: LeaguePodiumProps) {
  const t = useTranslations("leagues");

  const noPrizesNotice =
    category && !category.awardsYearEndPrizes ? (
      <div className="flex justify-end">
        <Badge variant="outline" data-testid="league-no-prizes-badge">
          {t("noPrizesNotice")}
        </Badge>
      </div>
    ) : null;

  if (entryStatus === "CANCELLED_NO_QUORUM") {
    return (
      <div className="space-y-3">
        {noPrizesNotice}
        <Card
          className="border-amber-500/40 bg-amber-500/10 p-6 text-center"
          data-testid="league-cancelled-quorum-banner"
        >
          <p className="font-semibold text-amber-200 text-base">
            {t("cancelledNoQuorumTitle")}
          </p>
          <p className="mt-1 text-amber-200/80 text-sm">
            {t("cancelledNoQuorumDesc")}
          </p>
        </Card>
      </div>
    );
  }

  if (podium.length === 0) {
    return (
      <div className="space-y-3">
        {noPrizesNotice}
        <Card className="p-6 text-center" data-testid="league-empty-podium">
          <p className="text-muted-foreground text-sm">{t("noStandingsYet")}</p>
        </Card>
      </div>
    );
  }

  const group1 = podium.find((g) => g.rank === 1);
  const group2 = podium.find((g) => g.rank === 2);
  const group3 = podium.find((g) => g.rank === 3);

  // Desktop podium order: 2nd (left) -> 1st (center elevated) -> 3rd (right)
  const orderedSlots = [
    group2 ? { rank: 2 as const, group: group2 } : null,
    group1 ? { rank: 1 as const, group: group1 } : null,
    group3 ? { rank: 3 as const, group: group3 } : null
  ].filter(Boolean) as Array<{ rank: 1 | 2 | 3; group: PodiumGroupView }>;

  return (
    <div className="space-y-4" data-testid="league-podium">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-primary" />
          <h2 className="font-semibold text-foreground text-lg">
            {t("podiumTitle")}
          </h2>
        </div>

        {category && !category.awardsYearEndPrizes ? (
          <Badge variant="outline" data-testid="league-no-prizes-badge">
            {t("noPrizesNotice")}
          </Badge>
        ) : null}
      </div>

      <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-3">
        {orderedSlots.map(({ rank, group }) => {
          const isFirst = rank === 1;
          const isSecond = rank === 2;
          const animClass = isFirst
            ? "animate-rallies-podium-1 md:order-2"
            : isSecond
              ? "animate-rallies-podium-2 md:order-1"
              : "animate-rallies-podium-3 md:order-3";

          const accentStyles = isFirst
            ? "border-amber-400/50 bg-gradient-to-b from-amber-500/15 via-card to-card md:min-h-[210px] shadow-md"
            : isSecond
              ? "border-slate-400/40 bg-gradient-to-b from-slate-400/10 via-card to-card md:min-h-[180px]"
              : "border-orange-500/40 bg-gradient-to-b from-orange-500/10 via-card to-card md:min-h-[164px]";

          const badgeStyles = isFirst
            ? "bg-amber-500/20 text-amber-300 border-amber-400/40"
            : isSecond
              ? "bg-slate-400/20 text-slate-200 border-slate-400/40"
              : "bg-orange-500/20 text-orange-300 border-orange-500/40";

          const label =
            rank === 1
              ? t("podiumPlace1")
              : rank === 2
                ? t("podiumPlace2")
                : t("podiumPlace3");

          return (
            <Card
              key={rank}
              data-testid={`podium-slot-${rank}`}
              className={cn(
                "flex flex-col justify-between p-4 transition-colors",
                animClass,
                accentStyles
              )}
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/60">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                    badgeStyles
                  )}
                >
                  {isFirst ? (
                    <Trophy className="h-3.5 w-3.5" />
                  ) : isSecond ? (
                    <Medal className="h-3.5 w-3.5" />
                  ) : (
                    <Award className="h-3.5 w-3.5" />
                  )}
                  {label}
                </span>
                {group.entries.length > 1 ? (
                  <span className="text-[11px] font-medium text-muted-foreground">
                    ×{group.entries.length}
                  </span>
                ) : null}
              </div>

              <div className="mt-3 space-y-2.5">
                {group.entries.map((entry) => {
                  const fullTitle = entry.partnerDisplayName
                    ? `${entry.displayName} / ${entry.partnerDisplayName}`
                    : entry.displayName;
                  const clubText = [entry.clubName, entry.partnerClubName]
                    .filter(Boolean)
                    .filter((v, idx, arr) => arr.indexOf(v) === idx)
                    .join(" · ");

                  return (
                    <div
                      key={`${entry.playerId}-${entry.partnerPlayerId ?? "single"}`}
                      className="flex items-start justify-between gap-2 rounded-lg bg-background/40 px-2.5 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground text-sm">
                          {fullTitle}
                        </p>
                        {clubText ? (
                          <p className="truncate text-muted-foreground text-xs">
                            {clubText}
                          </p>
                        ) : null}
                        {!entry.partnerDisplayName &&
                        entry.partnerNames.length > 0 ? (
                          <p className="truncate text-primary/90 text-[11px]">
                            {t("partnerPrefix")}: {entry.partnerNames.join(", ")}
                          </p>
                        ) : null}
                      </div>
                      <span className="shrink-0 font-bold text-primary text-sm">
                        {entry.points} {t("pointsUnit")}
                      </span>
                    </div>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
