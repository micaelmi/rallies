"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Share2, Trophy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  SteppedPodium,
  type SteppedPodiumSlot
} from "@/components/leagues/stepped-podium";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { PlayerFallbackAvatar } from "@/components/shared/sport-svgs";
import { TactileButton } from "@/components/shared/tactile-button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type {
  LeaguePlayerLinkStatus,
  PlacementPreviewItemView,
  TournamentFormat,
  TournamentParticipantView
} from "@/components/leagues/league-types";
import { matchesAthleteQuery } from "@/components/leagues/tournament-search-utils";
import { getApiBaseUrl } from "@/lib/api/config";
import { formatLocaleDate } from "@/lib/date-format";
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
  avatarUrl: string | null;
  partnerAvatarUrl: string | null;
  seedNumber: number | null;
  linkedUsername: string | null;
  partnerLinkedUsername: string | null;
  userId: string | null;
  linkStatus: LeaguePlayerLinkStatus | null;
  partnerUserId: string | null;
  partnerLinkStatus: LeaguePlayerLinkStatus | null;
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
  const tLeagues = useTranslations("leagues");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const trimmedSearch = searchQuery?.trim() ?? "";

  useEffect(() => {
    let active = true;
    void (async () => {
      const token = await getToken();
      if (!token || !active) return;
      const res = await fetch(`${getApiBaseUrl()}/identity/me`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store"
      }).catch(() => null);
      if (!res?.ok || !active) return;
      const me = (await res.json()) as { id?: string };
      if (me.id && active) {
        setCurrentUserId(me.id);
      }
    })();
    return () => {
      active = false;
    };
  }, [getToken]);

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
          avatarUrl: participant?.avatarUrl ?? null,
          partnerAvatarUrl: participant?.partnerAvatarUrl ?? null,
          seedNumber: participant?.seedNumber ?? null,
          linkedUsername: participant?.linkedUsername ?? null,
          partnerLinkedUsername: participant?.partnerLinkedUsername ?? null,
          userId: participant?.userId ?? null,
          linkStatus: participant?.linkStatus ?? null,
          partnerUserId: participant?.partnerUserId ?? null,
          partnerLinkStatus: participant?.partnerLinkStatus ?? null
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
      const formatted = formatLocaleDate(startsAt, locale);
      dateLabel = formatted === "—" ? null : formatted;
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
              <TactileButton
                tone="amber"
                size="sm"
                whileTap={{ y: 3 }}
                className="border-b-4"
                onClick={() => setIsShareOpen(true)}
                data-testid="share-podium-btn"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>{t("sharePodiumCta")}</span>
              </TactileButton>
            </div>
          </div>

          <SteppedPodium
            slots={podiumSlots.map<SteppedPodiumSlot>(({ rank, entries }) => ({
              rank,
              slotTestId: `standalone-podium-row-${rank}`,
              placeLabel:
                rank === 1
                  ? t("podiumPlace1")
                  : rank === 2
                    ? t("podiumPlace2")
                    : t("podiumPlace3"),
              entries: entries.map((entry, idx) => ({
                id: `${entry.leaguePlayerId}-${entry.partnerPlayerId ?? idx}`,
                displayName: entry.displayName,
                clubName: entry.clubName,
                avatarUrl: entry.avatarUrl,
                partnerDisplayName: entry.partnerDisplayName,
                partnerClubName: entry.partnerClubName,
                partnerAvatarUrl: entry.partnerAvatarUrl,
                pointsLabel: showPoints
                  ? `+${entry.pointsAwarded} ${tLeagues("pointsUnit")}`
                  : null
              }))
            }))}
            isDoubles={enrichedRows.some((r) => Boolean(r.partnerDisplayName))}
            championLabel={tLeagues("championRibbonSingular")}
            championsLabel={tLeagues("championsRibbon")}
          />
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
                      ? "border-[#FFB703]/70 bg-[#2C2004] text-[#FFD166] [.light_&]:border-amber-500 [.light_&]:bg-amber-100 [.light_&]:text-amber-900"
                      : row.placement === 2
                        ? "border-[#94A3B8]/65 bg-[#162033] text-[#E2E8F0] [.light_&]:border-slate-400 [.light_&]:bg-slate-100 [.light_&]:text-slate-800"
                        : row.placement === 3
                          ? "border-[#D97706]/70 bg-[#271506] text-[#FBBF24] [.light_&]:border-orange-500 [.light_&]:bg-orange-100 [.light_&]:text-orange-900"
                          : "border-border bg-muted text-muted-foreground";

                  const isCurrentUser = Boolean(
                    currentUserId &&
                      ((row.linkStatus === "ACCEPTED" &&
                        row.userId === currentUserId) ||
                        (row.partnerLinkStatus === "ACCEPTED" &&
                          row.partnerUserId === currentUserId))
                  );

                  return (
                    <tr
                      key={`${row.leaguePlayerId}-${row.partnerPlayerId ?? idx}`}
                      className={cn(
                        "border-b border-border/40 transition-colors",
                        isCurrentUser
                          ? "border-l-4 border-l-blue-500 bg-[#10254A] [.light_&]:bg-[#DBEAFE]"
                          : row.placement <= 3 && "bg-muted"
                      )}
                      data-testid={`standing-row-${row.placement}-${idx}`}
                    >
                      <td
                        className={cn(
                          "py-2.5 pr-3",
                          isCurrentUser && "pl-2 shadow-[inset_4px_0_0_0_#3b82f6]"
                        )}
                      >
                        <Badge
                          variant="outline"
                          className={cn(
                            "font-display text-xs font-extrabold tabular-nums",
                            rankBadgeClass
                          )}
                        >
                          #{row.placement}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex shrink-0 items-center -space-x-1.5">
                            <div className="h-6 w-6 overflow-hidden rounded-full border border-border bg-muted">
                              {row.avatarUrl ? (
                                <img
                                  src={row.avatarUrl}
                                  alt={row.displayName}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <PlayerFallbackAvatar
                                  seed={row.linkedUsername ?? row.leaguePlayerId}
                                />
                              )}
                            </div>
                            {row.partnerDisplayName ? (
                              <div className="h-6 w-6 overflow-hidden rounded-full border border-border bg-muted">
                                {row.partnerAvatarUrl ? (
                                  <img
                                    src={row.partnerAvatarUrl}
                                    alt={row.partnerDisplayName}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <PlayerFallbackAvatar
                                    seed={
                                      row.partnerLinkedUsername ??
                                      row.partnerPlayerId ??
                                      `${row.leaguePlayerId}-partner`
                                    }
                                  />
                                )}
                              </div>
                            ) : null}
                          </div>
                          <span className="font-medium text-foreground">
                            {athleteName}
                          </span>
                          {isCurrentUser ? (
                            <span className="inline-flex items-center rounded-full border border-blue-400/60 bg-blue-600/25 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-200 [.light_&]:border-blue-500 [.light_&]:bg-blue-100 [.light_&]:text-blue-900">
                              {tLeagues("youBadge")}
                            </span>
                          ) : null}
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
                        <td className="py-2.5 text-right">
                          <span className="inline-flex items-center rounded-md border border-blue-400/35 bg-[#0D1E3D] px-2 py-0.5 font-display text-xs font-extrabold text-blue-200 tabular-nums [.light_&]:border-blue-300 [.light_&]:bg-blue-100 [.light_&]:text-blue-900">
                            +{row.pointsAwarded} {tLeagues("pointsUnit")}
                          </span>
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
