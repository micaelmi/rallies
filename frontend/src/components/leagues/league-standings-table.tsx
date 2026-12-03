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
};

export function LeagueStandingsTable({
  viewMode,
  stages,
  rows,
  hasSearchQuery
}: LeagueStandingsTableProps) {
  const t = useTranslations("leagues");
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);

  if (rows.length === 0) {
    return null;
  }

  const matchedCount = rows.filter((r) => r.matchesSearch).length;

  return (
    <Card className="overflow-hidden" data-testid="league-standings-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card/70 px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Info className="h-3.5 w-3.5 shrink-0 text-primary" />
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
            <tr className="border-b border-border bg-muted/30 text-xs uppercase tracking-wider text-muted-foreground">
              <th className="sticky left-0 z-10 bg-card px-3 py-3 font-semibold">
                {t("rankColumn")}
              </th>
              <th className="sticky left-14 z-10 min-w-[175px] bg-card px-3 py-3 font-semibold border-r border-border/60">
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
              const breakdownByStage = new Map(
                row.stageBreakdown.map((cell) => [cell.tournamentId, cell])
              );
              const totalCols = 3 + (viewMode === "SEASON" ? stages.length : 0);

              return (
                <Fragment key={`${row.playerId}-${row.partnerPlayerId ?? "row"}`}>
                  <tr
                    data-testid={`standings-row-${row.playerId}`}
                    data-highlighted={row.matchesSearch ? "true" : "false"}
                    onClick={() =>
                      setExpandedPlayerId((prev) =>
                        prev === row.playerId ? null : row.playerId
                      )
                    }
                    className={cn(
                      "cursor-pointer transition-colors hover:bg-accent/40",
                      row.matchesSearch &&
                        "bg-primary/15 ring-1 ring-inset ring-primary/50"
                    )}
                  >
                    <td
                      className={cn(
                        "sticky left-0 z-10 w-14 px-3 py-3 font-bold tabular-nums",
                        row.matchesSearch ? "bg-primary/15" : "bg-card"
                      )}
                    >
                      <span className="inline-flex items-center gap-1">
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                        <span>
                          #{row.rank}
                          {row.isTied ? "=" : ""}
                        </span>
                      </span>
                    </td>

                    <td
                      className={cn(
                        "sticky left-14 z-10 min-w-[175px] border-r border-border/60 px-3 py-3",
                        row.matchesSearch ? "bg-primary/15" : "bg-card"
                      )}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {row.displayName}
                        </p>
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
                                  <span className="font-medium text-foreground">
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

                    <td className="px-4 py-3 text-right font-bold text-primary tabular-nums">
                      {row.totalPoints}
                    </td>
                  </tr>

                  {isExpanded ? (
                    <tr
                      className="bg-muted/20"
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
                                className="flex items-center justify-between rounded-lg border border-border/70 bg-card/80 px-3 py-2 text-xs"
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
                                <span className="font-bold text-primary">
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
