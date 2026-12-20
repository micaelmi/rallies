"use client";

import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight, Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type {
  StandingsRowView,
  StandingsStageColumnView
} from "./league-types";

type LeagueStandingsTableProps = {
  viewMode: "SEASON" | "STAGE";
  stages: StandingsStageColumnView[];
  rows: StandingsRowView[];
  hasSearchQuery: boolean;
  currentUserId?: string | null;
};

function getRankPillClass(rank: number): string {
  if (rank === 1) {
    return "border-[#FFB703]/70 bg-[#2C2004] text-[#FFD166] [.light_&]:border-amber-500 [.light_&]:bg-amber-100 [.light_&]:text-amber-900";
  }
  if (rank === 2) {
    return "border-[#94A3B8]/65 bg-[#162033] text-[#E2E8F0] [.light_&]:border-slate-400 [.light_&]:bg-slate-100 [.light_&]:text-slate-800";
  }
  if (rank === 3) {
    return "border-[#D97706]/70 bg-[#271506] text-[#FBBF24] [.light_&]:border-orange-500 [.light_&]:bg-orange-100 [.light_&]:text-orange-900";
  }
  return "border-border bg-muted text-muted-foreground";
}

export function LeagueStandingsTable({
  viewMode,
  stages,
  rows,
  hasSearchQuery,
  currentUserId = null
}: LeagueStandingsTableProps) {
  const t = useTranslations("leagues");
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);

  if (rows.length === 0) {
    return null;
  }

  const matchedCount = rows.filter((r) => r.matchesSearch).length;

  return (
    <Card className="overflow-hidden" data-testid="league-standings-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Info className="h-3.5 w-3.5 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
          <span>
            {viewMode === "SEASON"
              ? `${t("tieBreakerTitle")}: ${t("tieBreakerDesc")}`
              : t("tapToExpandHint")}
          </span>
        </div>

        {hasSearchQuery ? (
          <Badge variant="secondary" data-testid="league-search-matches-badge">
            {t("searchMatchesCount", { count: matchedCount })}
          </Badge>
        ) : null}
      </div>

      <div className="overflow-x-auto">
        <table
          className="w-full border-collapse text-left text-sm"
          data-testid="league-standings-table"
        >
          <thead>
            <tr className="border-b border-border bg-muted text-xs uppercase tracking-wider text-muted-foreground">
              <th className="sticky left-0 z-10 w-16 bg-card px-2.5 py-3 font-semibold">
                {t("rankColumn")}
              </th>
              <th className="sticky left-16 z-10 min-w-[175px] bg-card px-3 py-3 font-semibold border-r border-border/60">
                {t("playerColumn")}
              </th>
              {viewMode === "SEASON"
                ? stages.map((stage, idx) => (
                    <th
                      key={stage.tournamentId}
                      title={stage.name}
                      className="min-w-[68px] px-3 py-3 text-center font-semibold"
                    >
                      {t("stageShortPrefix")}
                      {stage.stageNumber ?? idx + 1}
                    </th>
                  ))
                : null}
              <th className="min-w-[84px] px-4 py-3 text-right font-semibold text-foreground">
                {t("totalColumn")}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border/60">
            {rows.map((row) => {
              const isExpanded = expandedPlayerId === row.playerId;
              const isCurrentUser = Boolean(
                currentUserId &&
                  (row.linkedUserId === currentUserId ||
                    row.partnerLinkedUserId === currentUserId)
              );
              const stickyCellBgClass = row.matchesSearch
                ? "bg-[#13294B] [.light_&]:bg-[#E0ECFF]"
                : isCurrentUser
                  ? "bg-[#10254A] [.light_&]:bg-[#DBEAFE]"
                  : "bg-card";
              const breakdownByStage = new Map(
                row.stageBreakdown.map((cell) => [cell.tournamentId, cell])
              );
              const totalCols = 3 + (viewMode === "SEASON" ? stages.length : 0);

              return (
                <Fragment key={`${row.playerId}-${row.partnerPlayerId ?? "row"}`}>
                  <tr
                    data-testid={`standings-row-${row.playerId}`}
                    data-highlighted={row.matchesSearch ? "true" : "false"}
                    data-current-user={isCurrentUser ? "true" : "false"}
                    onClick={() =>
                      setExpandedPlayerId((prev) =>
                        prev === row.playerId ? null : row.playerId
                      )
                    }
                    className={cn(
                      "cursor-pointer transition-colors hover:bg-accent",
                      isCurrentUser &&
                        "border-l-4 border-l-blue-500 bg-[#10254A] [.light_&]:bg-[#DBEAFE]",
                      row.matchesSearch &&
                        "bg-[#13294B] ring-1 ring-inset ring-primary/60 [.light_&]:bg-[#E0ECFF]"
                    )}
                  >
                    <td
                      className={cn(
                        "sticky left-0 z-10 w-16 px-2.5 py-3 font-bold tabular-nums",
                        stickyCellBgClass,
                        isCurrentUser && "shadow-[inset_4px_0_0_0_#3b82f6]"
                      )}
                    >
                      <span className="inline-flex items-center gap-1">
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        )}
                        <span
                          className={cn(
                            "inline-flex items-center rounded-md border px-1.5 py-0.5 font-display text-xs font-extrabold tabular-nums",
                            getRankPillClass(row.rank)
                          )}
                        >
                          #{row.rank}
                          {row.isTied ? "=" : ""}
                        </span>
                      </span>
                    </td>

                    <td
                      className={cn(
                        "sticky left-16 z-10 min-w-[175px] border-r border-border/60 px-3 py-3",
                        stickyCellBgClass
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-semibold text-foreground">
                            {row.displayName}
                          </p>
                          {isCurrentUser ? (
                            <span
                              data-testid={`standings-you-badge-${row.playerId}`}
                              className="inline-flex shrink-0 items-center rounded-full border border-blue-400/60 bg-blue-600/25 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-200 [.light_&]:border-blue-500 [.light_&]:bg-blue-100 [.light_&]:text-blue-900"
                            >
                              {t("youBadge")}
                            </span>
                          ) : null}
                        </div>
                        {row.clubName ? (
                          <p className="truncate text-xs text-muted-foreground">
                            {row.clubName}
                            {row.partnerClubName &&
                            row.partnerClubName !== row.clubName
                              ? ` · ${row.partnerClubName}`
                              : ""}
                          </p>
                        ) : null}
                        {viewMode === "SEASON" && row.partnerNames.length > 0 ? (
                          <p className="truncate text-[11px] text-primary/90">
                            {t("partnersLabel")}: {row.partnerNames.join(", ")}
                          </p>
                        ) : null}
                      </div>
                    </td>

                    {viewMode === "SEASON"
                      ? stages.map((stage) => {
                          const cell = breakdownByStage.get(stage.tournamentId);
                          if (stage.entryStatus === "CANCELLED_NO_QUORUM") {
                            return (
                              <td
                                key={stage.tournamentId}
                                className="px-3 py-3 text-center text-xs text-amber-400/80"
                              >
                                —
                              </td>
                            );
                          }
                          return (
                            <td
                              key={stage.tournamentId}
                              className="px-3 py-3 text-center tabular-nums"
                            >
                              {cell ? (
                                <div className="inline-flex flex-col items-center">
                                  <span className="font-display text-sm font-bold text-foreground tabular-nums">
                                    {cell.pointsAwarded}
                                  </span>
                                  <span className="text-[10px] text-muted-foreground">
                                    ({cell.placement}º)
                                  </span>
                                </div>
                              ) : (
                                <span className="text-muted-foreground/50">-</span>
                              )}
                            </td>
                          );
                        })
                      : null}

                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex items-center rounded-md border border-blue-400/35 bg-[#0D1E3D] px-2.5 py-0.5 font-display text-sm font-extrabold text-blue-200 tabular-nums [.light_&]:border-blue-300 [.light_&]:bg-blue-100 [.light_&]:text-blue-900">
                        {row.totalPoints}
                      </span>
                    </td>
                  </tr>

                  {isExpanded ? (
                    <tr
                      className="bg-muted"
                      data-testid={`standings-expanded-${row.playerId}`}
                    >
                      <td colSpan={totalCols} className="px-4 py-3">
                        <div className="space-y-3">
                          <div className="flex flex-wrap gap-3 text-xs">
                            <Badge variant="outline">
                              {t("highestStageStat")}: {row.highestStagePoints}{" "}
                              {t("pointsUnit")}
                            </Badge>
                            <Badge variant="outline">
                              {t("firstPlacesStat")}: {row.firstPlaceCount}
                            </Badge>
                            <Badge variant="outline">
                              {t("stagesAttendedStat")}: {row.stagesAttended}
                            </Badge>
                          </div>

                          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {row.stageBreakdown.map((cell) => (
                              <div
                                key={`${cell.tournamentId}-${cell.placement}`}
                                className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-medium text-foreground">
                                    {cell.stageName}
                                  </p>
                                  <p className="text-muted-foreground">
                                    {cell.placement}º
                                    {cell.partnerDisplayName
                                      ? ` · ${t("partnerPrefix")}: ${cell.partnerDisplayName}`
                                      : ""}
                                  </p>
                                </div>
                                <span className="font-display font-extrabold text-primary tabular-nums">
                                  {cell.pointsAwarded} {t("pointsUnit")}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
