"use client";

import React, { useMemo } from "react";
import { Pencil, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type {
  BracketEngineView,
  TournamentGroupStandingRow,
  TournamentParticipantView
} from "./league-types";
import { matchesAthleteQuery } from "./tournament-search-utils";

type TournamentCompetitorsViewProps = {
  bracket: BracketEngineView;
  searchQuery?: string | undefined;
  canManage?: boolean | undefined;
  onEditParticipant?: ((participant: TournamentParticipantView) => void) | undefined;
};

export function TournamentCompetitorsView({
  bracket,
  searchQuery,
  canManage = false,
  onEditParticipant
}: TournamentCompetitorsViewProps) {
  const t = useTranslations("leagues.bracket");
  const trimmedSearch = searchQuery?.trim() ?? "";

  const groupNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const grp of bracket.groups) {
      map.set(grp.id, grp.name);
    }
    return map;
  }, [bracket.groups]);

  const standingByParticipantId = useMemo(() => {
    const map = new Map<
      string,
      { groupName: string; standing: TournamentGroupStandingRow }
    >();
    for (const grp of bracket.groups) {
      for (const row of grp.standings) {
        map.set(row.participantId, { groupName: grp.name, standing: row });
      }
    }
    return map;
  }, [bracket.groups]);

  const placementByPlayerId = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of bracket.placementPreview) {
      map.set(item.leaguePlayerId, item.placement);
    }
    return map;
  }, [bracket.placementPreview]);

  const sortedParticipants = useMemo(() => {
    return bracket.participants
      .slice()
      .sort(
        (a, b) =>
          (a.seedNumber ?? Number.MAX_SAFE_INTEGER) -
            (b.seedNumber ?? Number.MAX_SAFE_INTEGER) ||
          a.displayName.localeCompare(b.displayName)
      );
  }, [bracket.participants]);

  const filteredParticipants = useMemo(() => {
    if (!trimmedSearch) return sortedParticipants;
    return sortedParticipants.filter((p) =>
      matchesAthleteQuery(trimmedSearch, p.displayName, p.partnerDisplayName)
    );
  }, [sortedParticipants, trimmedSearch]);

  return (
    <Card
      className="p-4 sm:p-5 space-y-4"
      data-testid="tournament-competitors-section"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
          <h3 className="font-semibold text-foreground text-base">
            {t("competitorsTitle")}
          </h3>
        </div>
        <Badge variant="outline" data-testid="competitors-count-badge">
          {trimmedSearch
            ? t("competitorsFilteredCount", {
                shown: filteredParticipants.length,
                total: sortedParticipants.length
              })
            : t("competitorsCount", { count: sortedParticipants.length })}
        </Badge>
      </div>

      {sortedParticipants.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {t("noCompetitorsYet")}
        </p>
      ) : filteredParticipants.length === 0 ? (
        <p
          className="py-6 text-center text-sm text-muted-foreground"
          data-testid="competitors-search-empty"
        >
          {t("noCompetitorsMatchSearch", { query: trimmedSearch })}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border/80 text-muted-foreground">
                <th className="py-2 pr-3 text-left">#</th>
                <th className="py-2 pr-3 text-left">{t("colAthlete")}</th>
                <th className="py-2 pr-3 text-left">{t("colClub")}</th>
                <th className="py-2 pr-3 text-left">{t("colGroup")}</th>
                <th className="py-2 text-right">{t("colStatus")}</th>
                {canManage && onEditParticipant ? (
                  <th className="py-2 pl-2 text-right w-10" />
                ) : null}
              </tr>
            </thead>
            <tbody>
              {filteredParticipants.map((p, idx) => {
                const groupName = p.groupId
                  ? (groupNameById.get(p.groupId) ?? "—")
                  : "—";
                const standingInfo = standingByParticipantId.get(p.id);
                const finalRank =
                  p.finalPlacement ??
                  placementByPlayerId.get(p.leaguePlayerId) ??
                  null;

                const athleteLabel = p.partnerDisplayName
                  ? `${p.displayName} / ${p.partnerDisplayName}`
                  : p.displayName;
                const clubLabel = p.partnerClubName
                  ? [p.clubName, p.partnerClubName].filter(Boolean).join(" / ")
                  : (p.clubName ?? "—");

                return (
                  <tr
                    key={p.id}
                    data-testid={`competitor-row-${p.id}`}
                    className={cn(
                      "border-b border-border/40",
                      trimmedSearch && "bg-primary/[0.03]"
                    )}
                  >
                    <td className="py-2.5 pr-3 font-mono text-muted-foreground tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-foreground">
                          {athleteLabel}
                        </span>
                        {p.linkedUsername ? (
                          <Link
                            href={`/profiles/${encodeURIComponent(p.linkedUsername)}`}
                            className="text-[11px] font-medium text-primary hover:underline"
                          >
                            @{p.linkedUsername}
                          </Link>
                        ) : null}
                        {p.partnerLinkedUsername ? (
                          <Link
                            href={`/profiles/${encodeURIComponent(p.partnerLinkedUsername)}`}
                            className="text-[11px] font-medium text-primary hover:underline"
                          >
                            @{p.partnerLinkedUsername}
                          </Link>
                        ) : null}
                        {p.seedNumber !== null &&
                        bracket.config.format !== "ROUND_ROBIN_ONLY" ? (
                          <Badge
                            variant="secondary"
                            className="h-4 px-1.5 text-[10px]"
                          >
                            {t("seedBadge", { num: p.seedNumber })}
                          </Badge>
                        ) : null}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-muted-foreground">
                      {clubLabel || "—"}
                    </td>
                    <td className="py-2.5 pr-3 text-muted-foreground">
                      {groupName}
                    </td>
                    <td className="py-2.5 text-right">
                      {finalRank !== null ? (
                        <Badge variant="outline" className="font-mono text-[10px]">
                          #{finalRank}
                        </Badge>
                      ) : standingInfo ? (
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <span>
                            {t("groupRankLabel", {
                              rank: standingInfo.standing.rank,
                              group: standingInfo.groupName
                            })}
                          </span>
                          {standingInfo.standing.advances ? (
                            <Badge
                              variant="success"
                              className="h-4 px-1 text-[10px]"
                            >
                              {t("qualifiesBadge")}
                            </Badge>
                          ) : null}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    {canManage && onEditParticipant ? (
                      <td className="py-2.5 pl-2 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0"
                          onClick={() => onEditParticipant(p)}
                          data-testid={`edit-competitor-btn-${p.id}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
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
  );
}
