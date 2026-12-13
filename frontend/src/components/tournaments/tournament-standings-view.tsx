"use client";

import React, { useMemo, useState } from "react";
import { Award, Medal, Share2, Trophy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type {
  PlacementPreviewItemView,
  TournamentFormat,
  TournamentParticipantView
} from "@/components/leagues/league-types";
import { matchesAthleteQuery } from "@/components/leagues/tournament-search-utils";
import { cn } from "@/lib/utils";
import type { PodiumShareData, PodiumShareEntry } from "./podium-share-card";
import { TournamentPodiumShareModal } from "./tournament-podium-share-modal";

type TournamentStandingsViewProps = {
  placementPreview: PlacementPreviewItemView[];
  participants: TournamentParticipantView[];
  hasThirdPlaceMatch: boolean;
  format?: TournamentFormat | null | undefined;
  searchQuery?: string | undefined;
  showPoints?: boolean | undefined;
  tournamentName?: string | undefined;
  categoryName?: string | undefined;
  location?: string | null | undefined;
  startsAt?: string | undefined;
  sharePath?: string | undefined;
};

type EnrichedStandingRow = PlacementPreviewItemView & {
  clubName: string | null;
  partnerClubName: string | null;
  seedNumber: number | null;
  linkedUsername: string | null;
  partnerLinkedUsername: string | null;
};

export function TournamentStandingsView({
  placementPreview,
  participants,
  hasThirdPlaceMatch,
  format,
  searchQuery,
  showPoints = false,
  tournamentName,
  categoryName,
  location,
  startsAt,
  sharePath
}: TournamentStandingsViewProps) {
  const t = useTranslations("leagues.bracket");
  const locale = useLocale();
  const [isShareOpen, setIsShareOpen] = useState(false);
  const trimmedSearch = searchQuery?.trim() ?? "";

  const enrichedRows = useMemo<EnrichedStandingRow[]>(() => {
    return placementPreview
      .map((item) => {
        const participant =
          participants.find(
            (p) =>
              p.leaguePlayerId === item.leaguePlayerId &&
              (p.partnerPlayerId ?? null) === (item.partnerPlayerId ?? null)
          ) ??
          participants.find((p) => p.leaguePlayerId === item.leaguePlayerId);

        return {
          ...item,
          clubName: participant?.clubName ?? null,
          partnerClubName: participant?.partnerClubName ?? null,
          seedNumber: participant?.seedNumber ?? null,
          linkedUsername: participant?.linkedUsername ?? null,
          partnerLinkedUsername: participant?.partnerLinkedUsername ?? null
        };
      })
      .sort(
        (a, b) =>
          a.placement - b.placement ||
          a.displayName.localeCompare(b.displayName)
      );
  }, [participants, placementPreview]);

  const podiumSlots = useMemo(() => {
    const first = enrichedRows.filter((r) => r.placement === 1);
    const second = enrichedRows.filter((r) => r.placement === 2);
    const thirdRaw = enrichedRows.filter((r) => r.placement === 3);
    const third = hasThirdPlaceMatch ? thirdRaw.slice(0, 1) : thirdRaw;

    return [
      second.length > 0 ? { rank: 2 as const, entries: second } : null,
      first.length > 0 ? { rank: 1 as const, entries: first } : null,
      third.length > 0 ? { rank: 3 as const, entries: third } : null
    ].filter(Boolean) as Array<{
      rank: 1 | 2 | 3;
      entries: EnrichedStandingRow[];
    }>;
  }, [enrichedRows, hasThirdPlaceMatch]);

  const thirdPlaceSlotCount =
    podiumSlots.find((slot) => slot.rank === 3)?.entries.length ?? 0;

  const filteredTableRows = useMemo(() => {
    if (!trimmedSearch) return enrichedRows;
    return enrichedRows.filter((row) =>
      matchesAthleteQuery(
        trimmedSearch,
        row.displayName,
        row.partnerDisplayName,
        row.clubName,
        row.partnerClubName,
        row.linkedUsername,
        row.partnerLinkedUsername
      )
    );
  }, [enrichedRows, trimmedSearch]);

  const formatClubText = (row: EnrichedStandingRow) => {
    return [row.clubName, row.partnerClubName]
      .filter(Boolean)
      .filter((val, idx, arr) => arr.indexOf(val) === idx)
      .join(" / ");
  };

  const shareData = useMemo<PodiumShareData>(() => {
    const entries: PodiumShareEntry[] = [];
    for (const slot of [
      podiumSlots.find((s) => s.rank === 1),
      podiumSlots.find((s) => s.rank === 2),
      podiumSlots.find((s) => s.rank === 3)
    ]) {
      if (!slot) continue;
      for (const entry of slot.entries) {
        const name = entry.partnerDisplayName
          ? `${entry.displayName} / ${entry.partnerDisplayName}`
          : entry.displayName;
        const username = [entry.linkedUsername, entry.partnerLinkedUsername]
          .filter(Boolean)
          .join(" / ");
        entries.push({
          placement: slot.rank,
          name,
          club: formatClubText(entry) || null,
          username: username || null
        });
      }
    }

    let dateLabel: string | null = null;
    if (startsAt) {
      const parsed = new Date(startsAt);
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
      tournamentName: tournamentName ?? t("tabFinalStandings"),
      categoryName: categoryName ?? "",
      dateLabel,
      location: location ?? null,
      hasThirdPlaceMatch,
      podiumTitle: t("tabFinalStandings"),
      placeLabels: {
        first: t("podiumPlace1"),
        second: t("podiumPlace2"),
        third: t("podiumPlace3")
      },
      entries,
      shareUrl: resolvedUrl
    };
  }, [
    categoryName,
    hasThirdPlaceMatch,
    locale,
    location,
    podiumSlots,
    sharePath,
    startsAt,
    t,
    tournamentName
  ]);

  return (
    <div className="space-y-6" data-testid="standalone-podium-section">
      {/* Visual Podium */}
      {podiumSlots.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-semibold text-foreground text-base">
              <Trophy className="h-4 w-4 text-amber-400" />
              <span>{t("tabFinalStandings")}</span>
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              {format !== "ROUND_ROBIN_ONLY" && thirdPlaceSlotCount > 0 ? (
                <Badge variant="outline" className="text-[11px]">
                  {hasThirdPlaceMatch
                    ? t("podiumThirdPlaceMatchBadge")
                    : t("podiumTiedThirdBadge")}
                </Badge>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setIsShareOpen(true)}
                className="gap-1.5"
                data-testid="share-podium-btn"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>{t("sharePodiumCta")}</span>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-3">
            {podiumSlots.map(({ rank, entries }) => {
              const isFirst = rank === 1;
              const isSecond = rank === 2;
              const orderClass = isFirst
                ? "md:order-2"
                : isSecond
                  ? "md:order-1"
                  : "md:order-3";

              const cardStyle = isFirst
                ? "border-amber-400/50 bg-gradient-to-b from-amber-500/15 via-card to-card md:min-h-[210px] shadow-md"
                : isSecond
                  ? "border-slate-400/40 bg-gradient-to-b from-slate-400/10 via-card to-card md:min-h-[180px]"
                  : "border-orange-500/40 bg-gradient-to-b from-orange-500/10 via-card to-card md:min-h-[164px]";

              const badgeStyle = isFirst
                ? "border-amber-400/40 bg-amber-500/20 text-amber-300"
                : isSecond
                  ? "border-slate-400/40 bg-slate-400/20 text-slate-200"
                  : "border-orange-500/40 bg-orange-500/20 text-orange-300";

              const placeLabel =
                rank === 1
                  ? t("podiumPlace1")
                  : rank === 2
                    ? t("podiumPlace2")
                    : t("podiumPlace3");

              return (
                <Card
                  key={rank}
                  data-testid={`standalone-podium-row-${rank}`}
                  className={cn(
                    "flex flex-col justify-between p-4 transition-colors",
                    orderClass,
                    cardStyle
                  )}
                >
                  <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-3">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                        badgeStyle
                      )}
                    >
                      {isFirst ? (
                        <Trophy className="h-3.5 w-3.5" />
                      ) : isSecond ? (
                        <Medal className="h-3.5 w-3.5" />
                      ) : (
                        <Award className="h-3.5 w-3.5" />
                      )}
                      {placeLabel}
                    </span>
                    {entries.length > 1 ? (
                      <span className="text-[11px] font-medium text-muted-foreground">
                        ×{entries.length}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-3 space-y-2.5">
                    {entries.map((entry, idx) => {
                      const title = entry.partnerDisplayName
                        ? `${entry.displayName} / ${entry.partnerDisplayName}`
                        : entry.displayName;
                      const clubText = formatClubText(entry);

                      return (
                        <div
                          key={`${entry.leaguePlayerId}-${entry.partnerPlayerId ?? idx}`}
                          className="flex items-start justify-between gap-2 rounded-lg bg-background/45 px-2.5 py-2"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="truncate font-semibold text-foreground text-sm">
                              {title}
                            </p>
                            {clubText ? (
                              <p className="truncate text-muted-foreground text-xs">
                                {clubText}
                              </p>
                            ) : null}
                            {entry.linkedUsername || entry.partnerLinkedUsername ? (
                              <div className="flex flex-wrap gap-1.5 pt-0.5 text-[11px]">
                                {entry.linkedUsername ? (
                                  <Link
                                    href={`/profiles/${encodeURIComponent(entry.linkedUsername)}`}
                                    className="font-medium text-primary hover:underline"
                                  >
                                    @{entry.linkedUsername}
                                  </Link>
                                ) : null}
                                {entry.partnerLinkedUsername ? (
                                  <Link
                                    href={`/profiles/${encodeURIComponent(entry.partnerLinkedUsername)}`}
                                    className="font-medium text-primary hover:underline"
                                  >
                                    @{entry.partnerLinkedUsername}
                                  </Link>
                                ) : null}
                              </div>
                            ) : null}
                          </div>

                          {showPoints ? (
                            <span className="shrink-0 font-bold text-primary text-xs">
                              +{entry.pointsAwarded} pts
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Full Final Ranking Table */}
      <Card
        className="space-y-4 p-4 sm:p-5"
        data-testid="tournament-standings-table"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-semibold text-foreground text-sm">
            {t("finalRankingTableTitle")}
          </h4>
          <Badge variant="outline">
            {trimmedSearch
              ? t("competitorsFilteredCount", {
                  shown: filteredTableRows.length,
                  total: enrichedRows.length
                })
              : t("competitorsCount", { count: enrichedRows.length })}
          </Badge>
        </div>

        {filteredTableRows.length === 0 ? (
          <p
            className="py-6 text-center text-sm text-muted-foreground"
            data-testid="standings-search-empty"
          >
            {t("noStandingsSearchMatch")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/80 text-muted-foreground">
                  <th className="py-2 pr-3 text-left">{t("rankingColRank")}</th>
                  <th className="py-2 pr-3 text-left">
                    {t("rankingColPlayer")}
                  </th>
                  <th className="py-2 pr-3 text-left">{t("rankingColClub")}</th>
                  <th className="py-2 pr-3 text-left">{t("rankingColSeed")}</th>
                  {showPoints ? (
                    <th className="py-2 text-right">{t("rankingColPoints")}</th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {filteredTableRows.map((row, idx) => {
                  const athleteName = row.partnerDisplayName
                    ? `${row.displayName} / ${row.partnerDisplayName}`
                    : row.displayName;
                  const clubText = formatClubText(row) || "—";
                  const rankBadgeClass =
                    row.placement === 1
                      ? "border-amber-400/50 bg-amber-500/20 text-amber-300"
                      : row.placement === 2
                        ? "border-slate-400/50 bg-slate-400/20 text-slate-200"
                        : row.placement === 3
                          ? "border-orange-500/50 bg-orange-500/20 text-orange-300"
                          : "border-border/70 bg-muted/30 text-muted-foreground";

                  return (
                    <tr
                      key={`${row.leaguePlayerId}-${row.partnerPlayerId ?? idx}`}
                      className={cn(
                        "border-b border-border/40",
                        row.placement <= 3 && "bg-muted/15"
                      )}
                      data-testid={`standing-row-${row.placement}-${idx}`}
                    >
                      <td className="py-2.5 pr-3">
                        <Badge
                          variant="outline"
                          className={cn(
                            "font-mono font-semibold tabular-nums",
                            rankBadgeClass
                          )}
                        >
                          #{row.placement}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-foreground">
                            {athleteName}
                          </span>
                          {row.linkedUsername ? (
                            <Link
                              href={`/profiles/${encodeURIComponent(row.linkedUsername)}`}
                              className="text-[11px] font-medium text-primary hover:underline"
                            >
                              @{row.linkedUsername}
                            </Link>
                          ) : null}
                          {row.partnerLinkedUsername ? (
                            <Link
                              href={`/profiles/${encodeURIComponent(row.partnerLinkedUsername)}`}
                              className="text-[11px] font-medium text-primary hover:underline"
                            >
                              @{row.partnerLinkedUsername}
                            </Link>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-muted-foreground">
                        {clubText}
                      </td>
                      <td className="py-2.5 pr-3 text-muted-foreground">
                        {row.seedNumber !== null ? `#${row.seedNumber}` : "—"}
                      </td>
                      {showPoints ? (
                        <td className="py-2.5 text-right font-semibold text-primary tabular-nums">
                          +{row.pointsAwarded}
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <TournamentPodiumShareModal
        open={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        data={shareData}
      />
    </div>
  );
}
