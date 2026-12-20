"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink, Eye, EyeOff, MapPin, Shield, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApiBaseUrl } from "@/lib/api/config";
import type { ProfileClubMembershipView } from "./profile-types";

type ProfileClubsSectionProps = {
  items: ProfileClubMembershipView[];
  showClubsOnProfile: boolean;
  canManageVisibility: boolean;
};

export function ProfileClubsSection({
  items,
  showClubsOnProfile,
  canManageVisibility
}: ProfileClubsSectionProps) {
  const t = useTranslations("profiles.public");
  const getToken = useOptionalAuthToken();
  const [localItems, setLocalItems] = useState(items);
  const [togglingClubId, setTogglingClubId] = useState<string | null>(null);

  useEffect(() => {
    setLocalItems(items);
  }, [items]);

  const roleLabel = (role: ProfileClubMembershipView["role"]) => {
    if (role === "OWNER") return t("clubRoleOwner");
    if (role === "ADMIN") return t("clubRoleAdmin");
    return t("clubRoleMember");
  };

  const handleToggleVisibility = async (
    clubId: string,
    currentlyVisible: boolean
  ) => {
    setTogglingClubId(clubId);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/clubs/profiles/me/memberships/${encodeURIComponent(clubId)}`,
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
          item.clubId === clubId
            ? { ...item, showOnProfile: !currentlyVisible }
            : item
        )
      );
    } finally {
      setTogglingClubId(null);
    }
  };

  return (
    <Card className="flex flex-col p-6" data-testid="profile-clubs-section">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 font-semibold text-foreground text-sm">
            <Users className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
            <span>{t("clubsTitle")}</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{t("clubsSubtitle")}</p>
        </div>
      </div>

      {canManageVisibility && !showClubsOnProfile ? (
        <div
          data-testid="profile-clubs-hidden-banner"
          className="mb-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
        >
          {t("clubsHiddenByOwner")}
        </div>
      ) : null}

      {localItems.length === 0 ? (
        <p
          className="text-muted-foreground text-xs leading-relaxed"
          data-testid="profile-clubs-empty"
        >
          {t("clubsEmpty")}
        </p>
      ) : (
        <div className="space-y-3">
          {localItems.map((item) => {
            const locationParts = [item.city, item.state, item.country]
              .filter(Boolean)
              .join(", ");
            const initial = item.clubName.trim().slice(0, 1).toUpperCase() || "C";

            return (
              <div
                key={item.clubId}
                data-testid={`profile-club-card-${item.clubSlug}`}
                className={`flex flex-col gap-2.5 rounded-xl border p-3.5 ${
                  item.showOnProfile
                    ? "border-border bg-muted"
                    : "border-dashed border-border bg-muted opacity-80"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {item.clubLogoUrl ? (
                      <img
                        src={item.clubLogoUrl}
                        alt={item.clubName}
                        className="h-10 w-10 shrink-0 rounded-lg border border-border object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-primary/10 font-bold text-sm text-primary">
                        {initial}
                      </div>
                    )}
                    <div className="min-w-0">
                      <Link
                        href={`/clubs/${encodeURIComponent(item.clubSlug)}`}
                        className="inline-flex items-center gap-1.5 font-semibold text-sm text-foreground hover:text-primary hover:underline"
                      >
                        <span className="truncate">{item.clubName}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </Link>
                      {locationParts ? (
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{locationParts}</span>
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {!item.showOnProfile ? (
                      <Badge variant="outline" className="text-[10px] text-muted-foreground">
                        {t("hiddenBadge")}
                      </Badge>
                    ) : null}
                    <Badge variant="secondary" className="gap-1 text-xs">
                      <Shield className="h-3 w-3" />
                      {roleLabel(item.role)}
                    </Badge>
                  </div>
                </div>

                {canManageVisibility ? (
                  <div className="flex justify-end border-t border-border/60 pt-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={togglingClubId === item.clubId}
                      data-testid={`toggle-club-visibility-${item.clubId}`}
                      onClick={() => handleToggleVisibility(item.clubId, item.showOnProfile)}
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
