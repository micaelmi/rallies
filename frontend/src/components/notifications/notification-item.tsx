"use client";

import React, { useState } from "react";
import {
  Check,
  CheckCircle2,
  Link2,
  Megaphone,
  ShieldCheck,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  XCircle
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
import {
  dispatchNotificationsUpdated,
  type NotificationActionStatus,
  type NotificationView
} from "./notification-types";

type NotificationItemProps = {
  notification: NotificationView;
  compact?: boolean | undefined;
  onMarkRead?: ((id: string) => Promise<void> | void) | undefined;
  onDelete?: ((id: string) => Promise<void> | void) | undefined;
  onActionComplete?:
    | ((
        notification: NotificationView,
        nextStatus: "ACCEPTED" | "DECLINED",
        feedbackMessage: string
      ) => void)
    | undefined;
  onNavigate?: (() => void) | undefined;
};

function strField(
  payload: Record<string, unknown>,
  key: string,
  fallback = ""
): string {
  const value = payload[key];
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function getNotificationHref(notification: NotificationView): string | null {
  const payload = notification.payload;

  switch (notification.type) {
    case "LEAGUE_PLAYER_INVITE": {
      const slug = strField(payload, "leagueSlug");
      return slug ? `/leagues/${slug}` : "/leagues";
    }
    case "TOURNAMENT_PLAYER_INVITE":
    case "TOURNAMENT_RESULT_LINKED": {
      const leagueSlug = strField(payload, "leagueSlug");
      if (leagueSlug) return `/leagues/${leagueSlug}`;
      const tournamentId = strField(payload, "tournamentId");
      if (tournamentId) return `/tournaments/${tournamentId}`;
      return notification.type === "TOURNAMENT_RESULT_LINKED"
        ? "/profiles/me"
        : "/tournaments";
    }
    case "CLUB_JOIN_REQUEST": {
      const clubSlug = strField(payload, "clubSlug");
      const clubId = strField(payload, "clubId");
      const targetClub = clubSlug || clubId;
      return targetClub
        ? `/clubs/${encodeURIComponent(targetClub)}?tab=members`
        : "/clubs";
    }
    case "CLUB_INVITE":
    case "CLUB_JOIN_APPROVED":
    case "CLUB_JOIN_REJECTED": {
      const clubSlug = strField(payload, "clubSlug");
      const clubId = strField(payload, "clubId");
      const targetClub = clubSlug || clubId;
      return targetClub ? `/clubs/${encodeURIComponent(targetClub)}` : "/clubs";
    }
    case "CLUB_ANNOUNCEMENT": {
      const clubSlug = strField(payload, "clubSlug");
      const clubId = strField(payload, "clubId");
      const targetClub = clubSlug || clubId;
      if (!targetClub) return "/clubs";
      const announcementId = strField(payload, "announcementId");
      const query = announcementId
        ? `?tab=announcements&announcementId=${encodeURIComponent(announcementId)}`
        : "?tab=announcements";
      return `/clubs/${encodeURIComponent(targetClub)}${query}`;
    }
    case "NEW_FOLLOWER": {
      const username = notification.actor?.username;
      return username ? `/profiles/${username}` : "/profiles";
    }
    default:
      return null;
  }
}

function NotificationTypeIcon({ type }: { type: NotificationView["type"] }) {
  switch (type) {
    case "LEAGUE_PLAYER_INVITE":
      return <Link2 className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />;
    case "TOURNAMENT_PLAYER_INVITE":
    case "TOURNAMENT_RESULT_LINKED":
      return <Trophy className="h-4 w-4 text-amber-400" />;
    case "CLUB_JOIN_REQUEST":
    case "CLUB_INVITE":
      return <Users className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />;
    case "CLUB_JOIN_APPROVED":
      return <ShieldCheck className="h-4 w-4 text-emerald-400" />;
    case "CLUB_JOIN_REJECTED":
      return <XCircle className="h-4 w-4 text-destructive" />;
    case "CLUB_ANNOUNCEMENT":
      return <Megaphone className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />;
    case "NEW_FOLLOWER":
      return <UserPlus className="h-4 w-4 text-emerald-400" />;
    default:
      return <CheckCircle2 className="h-4 w-4 text-muted-foreground" />;
  }
}

function formatRelativeTime(
  isoDate: string,
  locale: string,
  justNowLabel: string
): string {
  const date = new Date(isoDate);
  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  if (Math.abs(diffSeconds) < 45) {
    return justNowLabel;
  }

  try {
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
    const absSeconds = Math.abs(diffSeconds);
    if (absSeconds < 3600) {
      return rtf.format(Math.round(diffSeconds / 60), "minute");
    }
    if (absSeconds < 86400) {
      return rtf.format(Math.round(diffSeconds / 3600), "hour");
    }
    if (absSeconds < 604800) {
      return rtf.format(Math.round(diffSeconds / 86400), "day");
    }
  } catch {
    // Fallback to short date below
  }

  return date.toLocaleDateString(locale);
}

export function NotificationItem({
  notification,
  compact = false,
  onMarkRead,
  onDelete,
  onActionComplete,
  onNavigate
}: NotificationItemProps) {
  const t = useTranslations("notifications");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();

  const [busyAction, setBusyAction] = useState<"ACCEPT" | "DECLINE" | null>(
    null
  );
  const [actionError, setActionError] = useState<string | null>(null);

  const isUnread = notification.readAt === null;
  const payload = notification.payload;
  const actorName =
    notification.actor?.fullName?.trim() ||
    (notification.actor?.username ? `@${notification.actor.username}` : "") ||
    t("someone");

  const getCopy = (): { title: string; description: string } => {
    switch (notification.type) {
      case "LEAGUE_PLAYER_INVITE":
        return {
          title: t("types.LEAGUE_PLAYER_INVITE.title"),
          description: t("types.LEAGUE_PLAYER_INVITE.description", {
            leagueName: strField(payload, "leagueName", "League"),
            playerName: strField(payload, "playerName", "Player")
          })
        };
      case "TOURNAMENT_PLAYER_INVITE":
        return {
          title: t("types.TOURNAMENT_PLAYER_INVITE.title"),
          description: t("types.TOURNAMENT_PLAYER_INVITE.description", {
            tournamentName: strField(payload, "tournamentName", "Tournament"),
            playerName: strField(payload, "playerName", "Player")
          })
        };
      case "TOURNAMENT_RESULT_LINKED":
        return {
          title: t("types.TOURNAMENT_RESULT_LINKED.title"),
          description: t("types.TOURNAMENT_RESULT_LINKED.description", {
            tournamentName: strField(payload, "tournamentName", "Tournament")
          })
        };
      case "CLUB_INVITE":
        return {
          title: t("types.CLUB_INVITE.title"),
          description: t("types.CLUB_INVITE.description", {
            clubName: strField(payload, "clubName", "Club")
          })
        };
      case "CLUB_JOIN_REQUEST":
        return {
          title: t("types.CLUB_JOIN_REQUEST.title"),
          description: t("types.CLUB_JOIN_REQUEST.description", {
            requesterName: strField(payload, "requesterName", actorName),
            clubName: strField(payload, "clubName", "Club")
          })
        };
      case "CLUB_JOIN_APPROVED":
        return {
          title: t("types.CLUB_JOIN_APPROVED.title"),
          description: t("types.CLUB_JOIN_APPROVED.description", {
            clubName: strField(payload, "clubName", "Club")
          })
        };
      case "CLUB_JOIN_REJECTED":
        return {
          title: t("types.CLUB_JOIN_REJECTED.title"),
          description: t("types.CLUB_JOIN_REJECTED.description", {
            clubName: strField(payload, "clubName", "Club")
          })
        };
      case "CLUB_ANNOUNCEMENT":
        return {
          title: t("types.CLUB_ANNOUNCEMENT.title", {
            clubName: strField(payload, "clubName", "Club")
          }),
          description: t("types.CLUB_ANNOUNCEMENT.description", {
            announcementTitle: strField(payload, "announcementTitle", "")
          })
        };
      case "NEW_FOLLOWER":
        return {
          title: t("types.NEW_FOLLOWER.title"),
          description: t("types.NEW_FOLLOWER.description", {
            actorName
          })
        };
      default:
        return {
          title: t("types.GENERIC.title"),
          description: t("types.GENERIC.description")
        };
    }
  };

  const { title, description } = getCopy();
  const href = getNotificationHref(notification);
  const canRespondInline =
    notification.actionStatus === "PENDING" &&
    (notification.type === "LEAGUE_PLAYER_INVITE" ||
      notification.type === "TOURNAMENT_PLAYER_INVITE" ||
      notification.type === "CLUB_JOIN_REQUEST");

  const handleInlineAction = async (action: "ACCEPT" | "DECLINE") => {
    setBusyAction(action);
    setActionError(null);
    try {
      const token = await getToken();
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-locale": locale,
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      };

      if (notification.type === "LEAGUE_PLAYER_INVITE") {
        const inviteId =
          strField(payload, "inviteId") || notification.entityId || "";
        if (!inviteId) {
          setActionError(t("actionError"));
          return;
        }
        const res = await fetch(
          `${getApiBaseUrl()}/leagues/invites/${encodeURIComponent(inviteId)}/respond`,
          {
            method: "POST",
            headers,
            body: JSON.stringify({ action })
          }
        );
        if (!res.ok) {
          setActionError(t("actionError"));
          return;
        }
        const nextStatus = action === "ACCEPT" ? "ACCEPTED" : "DECLINED";
        const feedbackMsg =
          action === "ACCEPT"
            ? t("leagueInviteAccepted", {
                leagueName: strField(payload, "leagueName", "League")
              })
            : t("leagueInviteDeclined", {
                leagueName: strField(payload, "leagueName", "League")
              });
        onActionComplete?.(notification, nextStatus, feedbackMsg);
        dispatchNotificationsUpdated();
        return;
      }

      if (notification.type === "TOURNAMENT_PLAYER_INVITE") {
        const participantId = strField(payload, "participantId");
        if (!participantId) {
          setActionError(t("actionError"));
          return;
        }
        const res = await fetch(
          `${getApiBaseUrl()}/tournaments/profiles/me/results/${encodeURIComponent(participantId)}/respond`,
          {
            method: "POST",
            headers,
            body: JSON.stringify({ action })
          }
        );
        if (!res.ok) {
          setActionError(t("actionError"));
          return;
        }
        const nextStatus = action === "ACCEPT" ? "ACCEPTED" : "DECLINED";
        const feedbackMsg =
          action === "ACCEPT"
            ? t("tournamentInviteAccepted", {
                tournamentName: strField(payload, "tournamentName", "Tournament")
              })
            : t("tournamentInviteDeclined", {
                tournamentName: strField(payload, "tournamentName", "Tournament")
              });
        onActionComplete?.(notification, nextStatus, feedbackMsg);
        dispatchNotificationsUpdated();
        return;
      }

      if (notification.type === "CLUB_JOIN_REQUEST") {
        const clubId = strField(payload, "clubId");
        const requesterUserId =
          strField(payload, "requesterUserId") || notification.actorUserId || "";
        if (!clubId || !requesterUserId) {
          setActionError(t("actionError"));
          return;
        }
        const res = await fetch(
          `${getApiBaseUrl()}/clubs/${encodeURIComponent(clubId)}/members/${encodeURIComponent(requesterUserId)}`,
          {
            method: "PUT",
            headers,
            body: JSON.stringify({
              action: action === "ACCEPT" ? "ACCEPT" : "REJECT"
            })
          }
        );
        if (!res.ok) {
          setActionError(t("actionError"));
          return;
        }
        const nextStatus = action === "ACCEPT" ? "ACCEPTED" : "DECLINED";
        const feedbackMsg =
          action === "ACCEPT"
            ? t("clubRequestApproved", {
                requesterName: strField(payload, "requesterName", actorName),
                clubName: strField(payload, "clubName", "Club")
              })
            : t("clubRequestRejected", {
                requesterName: strField(payload, "requesterName", actorName)
              });
        onActionComplete?.(notification, nextStatus, feedbackMsg);
        dispatchNotificationsUpdated();
      }
    } catch {
      setActionError(t("actionError"));
    } finally {
      setBusyAction(null);
    }
  };

  const statusBadge = (status: NotificationActionStatus) => {
    if (status === "ACCEPTED") {
      return (
        <Badge
          variant="outline"
          className="border-emerald-500/40 bg-emerald-500/10 text-emerald-400 text-[11px]"
          data-testid={`notification-status-${notification.id}`}
        >
          {t("statusAccepted")}
        </Badge>
      );
    }
    if (status === "DECLINED") {
      return (
        <Badge
          variant="outline"
          className="border-border text-muted-foreground text-[11px]"
          data-testid={`notification-status-${notification.id}`}
        >
          {t("statusDeclined")}
        </Badge>
      );
    }
    if (status === "EXPIRED") {
      return (
        <Badge
          variant="outline"
          className="border-border text-muted-foreground text-[11px]"
          data-testid={`notification-status-${notification.id}`}
        >
          {t("statusExpired")}
        </Badge>
      );
    }
    return null;
  };

  return (
    <div
      data-testid={`notification-item-${notification.id}`}
      data-unread={isUnread ? "true" : "false"}
      className={cn(
        "flex items-start gap-3 rounded-xl border transition-colors",
        compact ? "p-3" : "p-4",
        isUnread
          ? "border-primary/35 bg-card border-l-4 border-l-primary"
          : "border-border bg-card"
      )}
    >
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-background">
        <NotificationTypeIcon type={notification.type} />
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              {isUnread ? (
                <span
                  className="h-2 w-2 shrink-0 rounded-full bg-primary"
                  aria-hidden="true"
                />
              ) : null}
              {href ? (
                <Link
                  href={href}
                  onClick={() => {
                    if (isUnread) {
                      void onMarkRead?.(notification.id);
                    }
                    onNavigate?.();
                  }}
                  className="text-sm font-semibold text-foreground hover:text-primary hover:underline line-clamp-1"
                >
                  {title}
                </Link>
              ) : (
                <p className="text-sm font-semibold text-foreground line-clamp-1">
                  {title}
                </p>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
              {description}
            </p>
          </div>

          <span className="shrink-0 text-[11px] text-muted-foreground whitespace-nowrap">
            {formatRelativeTime(notification.createdAt, locale, t("justNow"))}
          </span>
        </div>

        {actionError ? (
          <p className="text-xs text-destructive" role="alert">
            {actionError}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-2">
            {canRespondInline ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  disabled={busyAction !== null}
                  onClick={() => void handleInlineAction("ACCEPT")}
                  data-testid={`notification-accept-${notification.id}`}
                >
                  {busyAction === "ACCEPT"
                    ? t("processing")
                    : notification.type === "CLUB_JOIN_REQUEST"
                      ? t("approve")
                      : t("accept")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 px-2.5 text-xs"
                  disabled={busyAction !== null}
                  onClick={() => void handleInlineAction("DECLINE")}
                  data-testid={`notification-decline-${notification.id}`}
                >
                  {busyAction === "DECLINE"
                    ? t("processing")
                    : notification.type === "CLUB_JOIN_REQUEST"
                      ? t("reject")
                      : t("decline")}
                </Button>
              </>
            ) : (
              statusBadge(notification.actionStatus)
            )}
          </div>

          <div className="flex items-center gap-1 ml-auto">
            {isUnread && onMarkRead ? (
              <button
                type="button"
                onClick={() => void onMarkRead(notification.id)}
                title={t("markRead")}
                aria-label={t("markRead")}
                data-testid={`notification-mark-read-${notification.id}`}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              >
                <Check className="h-3.5 w-3.5" />
                {!compact ? <span>{t("markRead")}</span> : null}
              </button>
            ) : null}

            {!compact && onDelete ? (
              <button
                type="button"
                onClick={() => void onDelete(notification.id)}
                title={t("dismiss")}
                aria-label={t("dismiss")}
                data-testid={`notification-delete-${notification.id}`}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
