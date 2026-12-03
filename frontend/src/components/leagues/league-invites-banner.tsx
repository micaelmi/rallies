"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Link2, ShieldCheck, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApiBaseUrl } from "@/lib/api/config";
import type { LeaguePlayerInviteView } from "./league-types";

export function LeagueInvitesBanner() {
  const t = useTranslations("leagues");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();

  const [invites, setInvites] = useState<LeaguePlayerInviteView[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadInvites = useCallback(async () => {
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/invites/me?status=PENDING`,
        {
          headers: {
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          cache: "no-store"
        }
      );
      if (!res.ok) return;
      const data = (await res.json()) as { items?: LeaguePlayerInviteView[] };
      setInvites(data.items ?? []);
    } catch {
      // Non-fatal dashboard banner
    } finally {
      setLoaded(true);
    }
  }, [getToken, locale]);

  useEffect(() => {
    void loadInvites();
  }, [loadInvites]);

  const handleRespond = async (
    invite: LeaguePlayerInviteView,
    action: "ACCEPT" | "DECLINE"
  ) => {
    setRespondingId(invite.id);
    setFeedback(null);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/leagues/invites/${encodeURIComponent(invite.id)}/respond`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ action })
        }
      );
      if (res.ok) {
        setInvites((prev) => prev.filter((item) => item.id !== invite.id));
        setFeedback(
          action === "ACCEPT"
            ? t("inviteAcceptedToast", { leagueName: invite.leagueName })
            : t("inviteDeclinedToast", { leagueName: invite.leagueName })
        );
      }
    } finally {
      setRespondingId(null);
    }
  };

  if (!loaded && invites.length === 0) {
    return null;
  }

  if (invites.length === 0 && !feedback) {
    return null;
  }

  return (
    <div className="space-y-3" data-testid="league-invites-banner">
      {feedback ? (
        <div
          className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-300"
          data-testid="league-invite-feedback"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="rounded p-0.5 hover:bg-emerald-500/20"
            aria-label="Dismiss"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {invites.length > 0 ? (
        <Card className="border-primary/35 bg-gradient-to-br from-primary/10 via-card/90 to-sky-500/5 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-primary" />
              <div>
                <h2 className="font-semibold text-foreground text-sm sm:text-base">
                  {t("invitesBannerTitle")}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {t("invitesBannerSubtitle")}
                </p>
              </div>
            </div>
            <Badge variant="default">{invites.length}</Badge>
          </div>

          <div className="space-y-2.5">
            {invites.map((invite) => {
              const isBusy = respondingId === invite.id;
              return (
                <div
                  key={invite.id}
                  data-testid={`league-invite-card-${invite.id}`}
                  className="flex flex-col gap-3 rounded-xl border border-border/80 bg-card/80 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/leagues/${invite.leagueSlug}`}
                        className="font-semibold text-sm text-primary hover:underline truncate"
                      >
                        {invite.leagueName}
                      </Link>
                      {invite.playerClubName ? (
                        <Badge variant="outline" className="text-[11px]">
                          {invite.playerClubName}
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      <span>
                        {t("inviteCardPlayerLabel", {
                          playerName: invite.playerDisplayName
                        })}
                      </span>
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => void handleRespond(invite, "ACCEPT")}
                      data-testid={`accept-invite-btn-${invite.id}`}
                    >
                      {isBusy ? t("respondingInvite") : t("acceptInvite")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => void handleRespond(invite, "DECLINE")}
                      data-testid={`decline-invite-btn-${invite.id}`}
                    >
                      {t("declineInvite")}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
