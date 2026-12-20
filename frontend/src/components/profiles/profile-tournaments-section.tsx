"use client";

import React, { useEffect, useState } from "react";
import { Calendar, ExternalLink, Eye, EyeOff, MapPin, Trophy, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApiBaseUrl } from "@/lib/api/config";
import type { ProfileStandaloneTournamentResultView } from "./profile-types";

type ProfileTournamentsSectionProps = {
  items: ProfileStandaloneTournamentResultView[];
  canManageVisibility: boolean;
};

function placementMedal(placement: number | null): string {
  if (placement === 1) return "🥇";
  if (placement === 2) return "🥈";
  if (placement === 3) return "🥉";
  return "";
}

export function ProfileTournamentsSection({
  items,
  canManageVisibility
}: ProfileTournamentsSectionProps) {
  const t = useTranslations("profiles.public");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();
  const [localItems, setLocalItems] = useState(items);
  const [togglingParticipantId, setTogglingParticipantId] = useState<string | null>(null);

  useEffect(() => {
    setLocalItems(items);
  }, [items]);

  const handleToggleVisibility = async (
    participantId: string,
    currentlyVisible: boolean
  ) => {
    setTogglingParticipantId(participantId);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/tournaments/profiles/me/results/${encodeURIComponent(participantId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ showOnProfile: !currentlyVisible })
        }
      );
      if (!res.ok) return;
      setLocalItems((prev) =>
        prev.map((item) =>
          item.participantId === participantId
            ? { ...item, showOnProfile: !currentlyVisible }
            : item
        )
      );
    } finally {
      setTogglingParticipantId(null);
    }
  };

  return (
    <Card className="flex flex-col p-6" data-testid="profile-tournaments-section">
      <div className="mb-4">
        <div className="flex items-center gap-2 font-semibold text-foreground text-sm">
          <Trophy className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
          <span>{t("tournamentsTitle")}</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{t("tournamentsSubtitle")}</p>
      </div>

      {localItems.length === 0 ? (
        <p
          className="text-muted-foreground text-xs leading-relaxed"
          data-testid="profile-tournaments-empty"
        >
          {t("tournamentsEmpty")}
        </p>
      ) : (
        <div className="space-y-3">
          {localItems.map((item) => {
            const medal = placementMedal(item.finalPlacement);
            const formattedDate = new Intl.DateTimeFormat(locale, {
              year: "numeric",
              month: "short",
              day: "numeric"
            }).format(new Date(item.startsAt));

            return (
              <div
                key={item.participantId}
                data-testid={`profile-tournament-card-${item.participantId}`}
                className={`flex flex-col gap-2.5 rounded-xl border p-3.5 ${
                  item.showOnProfile
                    ? "border-border bg-muted"
                    : "border-dashed border-border bg-muted opacity-80"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/tournaments/${encodeURIComponent(item.tournamentId)}`}
                      className="inline-flex items-center gap-1.5 font-semibold text-sm text-foreground hover:text-primary hover:underline"
                    >
                      <span className="truncate">{item.tournamentName}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {item.categoryName} ({item.categoryCode})
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {!item.showOnProfile ? (
                      <Badge variant="outline" className="text-[10px] text-muted-foreground">
                        {t("hiddenBadge")}
                      </Badge>
                    ) : null}
                    {item.finalPlacement !== null ? (
                      <Badge
                        variant={item.finalPlacement <= 3 ? "default" : "secondary"}
                        className="font-bold tabular-nums"
                      >
                        {medal ? `${medal} ` : ""}
                        {t("placementRank", { placement: item.finalPlacement })}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs">
                        {item.engineStatus === "COMPLETED"
                          ? t("completedStatus")
                          : t("inProgressStatus")}
                      </Badge>
                    )}
                  </div>
                </div>

                {item.matchFormat === "DOUBLES" && item.partnerDisplayName ? (
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Users className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {t("doublesPartnerLabel", {
                        partners: item.partnerDisplayName
                      })}
                    </span>
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3 shrink-0" />
                    {formattedDate}
                  </span>
                  {item.location ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {item.location}
                    </span>
                  ) : null}
                </div>

                {canManageVisibility ? (
                  <div className="flex justify-end border-t border-border/60 pt-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={togglingParticipantId === item.participantId}
                      data-testid={`toggle-tournament-visibility-${item.participantId}`}
                      onClick={() =>
                        handleToggleVisibility(item.participantId, item.showOnProfile)
                      }
                      className="h-7 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
                    >
                      {item.showOnProfile ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>{t("hideFromProfile")}</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          <span>{t("showOnProfile")}</span>
                        </>
                      )}
                    </Button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
