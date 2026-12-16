"use client";

import React, { useMemo, useState } from "react";
import { Share2, Trophy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { MascotLottie } from "@/components/shared/mascot-lottie";
import { TactileButton } from "@/components/shared/tactile-button";
import type {
  PodiumShareData,
  PodiumShareEntry
} from "@/components/tournaments/podium-share-card";
import { TournamentPodiumShareModal } from "@/components/tournaments/tournament-podium-share-modal";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type {
  LeagueCategoryView,
  PodiumGroupView,
  TournamentCategoryEntryStatus
} from "./league-types";
import { SteppedPodium, type SteppedPodiumSlot } from "./stepped-podium";

type LeaguePodiumProps = {
  podium: PodiumGroupView[];
  category: LeagueCategoryView | null;
  entryStatus: TournamentCategoryEntryStatus | null;
  leagueName?: string;
  seasonName?: string | null;
  stageName?: string | null;
  stageDate?: string | null;
  stageLocation?: string | null;
  sharePath?: string;
};

export function LeaguePodium({
  podium,
  category,
  entryStatus,
  leagueName,
  seasonName,
  stageName,
  stageDate,
  stageLocation,
  sharePath
}: LeaguePodiumProps) {
  const t = useTranslations("leagues");
  const tBracket = useTranslations("leagues.bracket");
  const locale = useLocale();
  const [isShareOpen, setIsShareOpen] = useState(false);

  const noPrizesNotice =
    category && !category.awardsYearEndPrizes ? (
      <div className="flex justify-end">
        <Badge variant="outline" data-testid="league-no-prizes-badge">
          {t("noPrizesNotice")}
        </Badge>
      </div>
    ) : null;

  const group1 = podium.find((g) => g.rank === 1);
  const group2 = podium.find((g) => g.rank === 2);
  const group3 = podium.find((g) => g.rank === 3);

  const slots = useMemo<SteppedPodiumSlot[]>(() => {
    // Desktop podium order: 2nd (left) -> 1st (center elevated) -> 3rd (right)
    const raw = [
      group2 ? { rank: 2 as const, group: group2 } : null,
      group1 ? { rank: 1 as const, group: group1 } : null,
      group3 ? { rank: 3 as const, group: group3 } : null
    ].filter(Boolean) as Array<{ rank: 1 | 2 | 3; group: PodiumGroupView }>;

    return raw.map(({ rank, group }) => ({
      rank,
      slotTestId: `podium-slot-${rank}`,
      placeLabel:
        rank === 1
          ? t("podiumPlace1")
          : rank === 2
            ? t("podiumPlace2")
            : t("podiumPlace3"),
      entries: group.entries.map((entry) => ({
        id: `${entry.playerId}-${entry.partnerPlayerId ?? "single"}`,
        displayName: entry.displayName,
        clubName: entry.clubName,
        avatarUrl: entry.avatarUrl ?? null,
        partnerDisplayName: entry.partnerDisplayName,
        partnerClubName: entry.partnerClubName,
        partnerAvatarUrl: entry.partnerAvatarUrl ?? null,
        partnerNames: entry.partnerNames,
        pointsLabel: `${entry.points} ${t("pointsUnit")}`
      }))
    }));
  }, [group1, group2, group3, t]);

  const shareData = useMemo<PodiumShareData>(() => {
    const entries: PodiumShareEntry[] = [];
    for (const group of [group1, group2, group3]) {
      if (!group) continue;
      for (const entry of group.entries) {
        const name = entry.partnerDisplayName
          ? `${entry.displayName} / ${entry.partnerDisplayName}`
          : entry.displayName;
        const club = [entry.clubName, entry.partnerClubName]
          .filter(Boolean)
          .filter((v, idx, arr) => arr.indexOf(v) === idx)
          .join(" / ");
        entries.push({
          placement: group.rank,
          name,
          club: club || null,
          username: null
        });
      }
    }

    let dateLabel: string | null = null;
    if (stageDate) {
      const parsed = new Date(stageDate);
      if (!Number.isNaN(parsed.getTime())) {
        dateLabel = new Intl.DateTimeFormat(locale, {
          dateStyle: "medium"
        }).format(parsed);
      }
    }

    let resolvedUrl = sharePath ?? "";
    if (typeof window !== "undefined") {
      resolvedUrl = sharePath
        ? `${window.location.origin}/${locale}${sharePath}`
        : window.location.href;
    }

    return {
      tournamentName: stageName ?? leagueName ?? t("podiumTitle"),
      categoryName: category?.name ?? seasonName ?? "",
      dateLabel,
      location: stageLocation ?? null,
      hasThirdPlaceMatch: (group3?.entries.length ?? 0) <= 1,
      podiumTitle: t("podiumTitle"),
      placeLabels: {
        first: t("podiumPlace1"),
        second: t("podiumPlace2"),
        third: t("podiumPlace3")
      },
      entries,
      shareUrl: resolvedUrl
    };
  }, [
    category?.name,
    group1,
    group2,
    group3,
    leagueName,
    locale,
    seasonName,
    sharePath,
    stageDate,
    stageLocation,
    stageName,
    t
  ]);

  if (entryStatus === "CANCELLED_NO_QUORUM") {
    return (
      <div className="space-y-3">
        {noPrizesNotice}
        <Card
          className="border-amber-500/50 bg-card p-6 text-center"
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
        <Card
          className="flex flex-col items-center p-8 text-center"
          data-testid="league-empty-podium"
        >
          <MascotLottie
            variant="emptyTable"
            alt={t("podiumTitle")}
            className="mb-3 h-20 w-20"
          />
          <p className="text-muted-foreground text-sm">{t("noStandingsYet")}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="league-podium">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[#FFB703]" />
          <h2 className="font-semibold text-foreground text-lg">
            {t("podiumTitle")}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {category && !category.awardsYearEndPrizes ? (
            <Badge variant="outline" data-testid="league-no-prizes-badge">
              {t("noPrizesNotice")}
            </Badge>
          ) : null}

          <TactileButton
            tone="amber"
            size="sm"
            whileTap={{ y: 3 }}
            className="border-b-4"
            onClick={() => setIsShareOpen(true)}
            data-testid="league-share-podium-btn"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>{tBracket("sharePodiumCta")}</span>
          </TactileButton>
        </div>
      </div>

      <SteppedPodium
        slots={slots}
        isDoubles={category?.matchFormat === "DOUBLES"}
        championLabel={t("championRibbonSingular")}
        championsLabel={t("championsRibbon")}
        partnerPrefix={t("partnerPrefix")}
        partnersLabel={t("partnersLabel")}
      />

      <TournamentPodiumShareModal
        open={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        data={shareData}
      />
    </div>
  );
}
