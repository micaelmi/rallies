import React from "react";
import { Award, ExternalLink, Medal, Trophy, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { ProfileLeagueStandingCardView } from "./league-types";

type ProfileLeaguesSectionProps = {
  items: ProfileLeagueStandingCardView[];
};

const placementMedal = (placement: number): string => {
  if (placement === 1) return "🥇";
  if (placement === 2) return "🥈";
  if (placement === 3) return "🥉";
  return `#${placement}`;
};

export function ProfileLeaguesSection({ items }: ProfileLeaguesSectionProps) {
  const t = useTranslations("profiles.public");

  return (
    <Card className="mt-8 p-6" data-testid="profile-leagues-section">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-base text-foreground">
            <Trophy className="h-4 w-4 text-primary" />
            {t("leaguesRankingsTitle")}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t("leaguesRankingsSubtitle")}
          </p>
        </div>
        {items.length > 0 ? (
          <Badge variant="secondary">{items.length}</Badge>
        ) : null}
      </div>

      {items.length === 0 ? (
        <p
          className="text-sm text-muted-foreground italic"
          data-testid="profile-leagues-empty"
        >
          {t("leaguesRankingsEmpty")}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((item) => (
            <div
              key={`${item.leagueId}-${item.categoryId}`}
              data-testid={`profile-league-card-${item.leagueSlug}-${item.categoryCode}`}
              className="flex flex-col justify-between gap-3 rounded-xl border border-border/80 bg-muted/15 p-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/leagues/${encodeURIComponent(item.leagueSlug)}?seasonId=${encodeURIComponent(item.seasonId)}&categoryId=${encodeURIComponent(item.categoryId)}`}
                      className="inline-flex items-center gap-1.5 font-semibold text-sm text-foreground hover:text-primary hover:underline"
                    >
                      <span className="truncate">{item.leagueName}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {item.seasonName} · {item.categoryName} ({item.categoryCode})
                    </p>
                  </div>

                  <Badge
                    variant={item.rank <= 3 ? "default" : "secondary"}
                    className="shrink-0 font-bold tabular-nums"
                  >
                    {t("rankLabel", { rank: item.rank })}
                    {item.isTied ? "=" : ""}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge variant="outline" className="tabular-nums">
                    {t("pointsLabel", { points: item.totalPoints })}
                  </Badge>
                  <Badge variant="outline">
                    {t("stagesLabel", { count: item.stagesAttended })}
                  </Badge>
                  {item.awardsYearEndPrizes ? (
                    <Badge variant="secondary" className="gap-1">
                      <Award className="h-3 w-3 text-amber-400" />
                      {t("prizeEligibleBadge")}
                    </Badge>
                  ) : null}
                </div>

                {item.matchFormat === "DOUBLES" && item.partnerNames.length > 0 ? (
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Users className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {t("doublesPartnerLabel", {
                        partners: item.partnerNames.join(", ")
                      })}
                    </span>
                  </p>
                ) : null}
              </div>

              {item.recentPodiums.length > 0 ? (
                <div className="border-t border-border/60 pt-2.5">
                  <p className="mb-1.5 flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    <Medal className="h-3 w-3 text-amber-400" />
                    {t("recentPodiumsLabel")}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {item.recentPodiums.map((podium) => (
                      <span
                        key={`${podium.tournamentId}-${podium.categoryId}`}
                        className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-card/80 px-2 py-0.5 text-[11px] text-foreground"
                      >
                        <span>{placementMedal(podium.placement)}</span>
                        <span className="truncate max-w-[160px]">
                          {podium.stageName}
                        </span>
                        <span className="text-muted-foreground tabular-nums">
                          ({podium.pointsAwarded} pts)
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
