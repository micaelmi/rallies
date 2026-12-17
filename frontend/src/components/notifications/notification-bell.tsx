"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, CheckCircle2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Button } from "@/components/ui/button";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
import { NotificationItem } from "./notification-item";
import {
  dispatchNotificationsUpdated,
  NOTIFICATIONS_UPDATED_EVENT,
  type ListNotificationsResponse,
  type NotificationView
} from "./notification-types";

type NotificationBellProps = {
  hasClerk: boolean;
};

export function NotificationBell({ hasClerk }: NotificationBellProps) {
  const t = useTranslations("notifications");
  const locale = useLocale();
  const pathname = usePathname();
  const getToken = useOptionalAuthToken();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationView[]>([]);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const buildHeaders = useCallback(async (): Promise<Record<string, string> | null> => {
    const token = await getToken();
    if (hasClerk && !token) {
      return null;
    }
    return {
      "x-locale": locale,
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  }, [getToken, hasClerk, locale]);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const headers = await buildHeaders();
      if (!headers) return;

      const res = await fetch(`${getApiBaseUrl()}/notifications/unread-count`, {
        headers,
        cache: "no-store"
      });
      if (!res.ok) return;
      const data = (await res.json()) as { unreadCount?: number };
      if (typeof data.unreadCount === "number") {
        setUnreadCount(data.unreadCount);
      }
    } catch {
      // Keep last known count on transient network failure.
    }
  }, [buildHeaders]);

  const fetchRecentNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await buildHeaders();
      if (!headers) return;

      const res = await fetch(`${getApiBaseUrl()}/notifications?limit=8`, {
        headers,
        cache: "no-store"
      });
      if (!res.ok) return;
      const data = (await res.json()) as ListNotificationsResponse;
      setItems(data.items ?? []);
      if (typeof data.unreadCount === "number") {
        setUnreadCount(data.unreadCount);
      }
    } catch {
      // Non-fatal popover fetch failure.
    } finally {
      setLoading(false);
    }
  }, [buildHeaders]);

  useEffect(() => {
    void fetchUnreadCount();
  }, [fetchUnreadCount, pathname]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleFocus = () => {
      void fetchUnreadCount();
      if (open) {
        void fetchRecentNotifications();
      }
    };

    const handleUpdated = () => {
      void fetchUnreadCount();
      if (open) {
        void fetchRecentNotifications();
      }
    };

    window.addEventListener("focus", handleFocus);
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handleUpdated);
    return () => {
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, handleUpdated);
    };
  }, [fetchUnreadCount, fetchRecentNotifications, open]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      setFeedback(null);
      void fetchRecentNotifications();
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      const headers = await buildHeaders();
      if (!headers) return;
      const res = await fetch(
        `${getApiBaseUrl()}/notifications/${encodeURIComponent(id)}/read`,
        {
          method: "PATCH",
          headers
        }
      );
      if (!res.ok) return;
      const updated = (await res.json()) as NotificationView;
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...updated } : item))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      dispatchNotificationsUpdated();
    } catch {
      // Non-fatal
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      const headers = await buildHeaders();
      if (!headers) return;
      const res = await fetch(`${getApiBaseUrl()}/notifications/read-all`, {
        method: "POST",
        headers
      });
      if (!res.ok) return;
      const nowIso = new Date().toISOString();
      setItems((prev) =>
        prev.map((item) =>
          item.readAt ? item : { ...item, readAt: nowIso }
        )
      );
      setUnreadCount(0);
      dispatchNotificationsUpdated();
    } finally {
      setMarkingAll(false);
    }
  };

  const handleActionComplete = (
    target: NotificationView,
    nextStatus: "ACCEPTED" | "DECLINED",
    feedbackMessage: string
  ) => {
    const nowIso = new Date().toISOString();
    setItems((prev) =>
      prev.map((item) =>
        item.id === target.id
          ? {
              ...item,
              actionStatus: nextStatus,
              readAt: item.readAt ?? nowIso,
              actedAt: nowIso
            }
          : item
      )
    );
    if (target.readAt === null) {
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
    setFeedback(feedbackMessage);
  };

  return (
    <div ref={containerRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={handleToggle}
        aria-label={t("bellLabel")}
        aria-expanded={open}
        data-testid="notification-bell-trigger"
        className="relative h-9 w-9 text-muted-foreground hover:text-foreground"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 ? (
          <span
            data-testid="notification-unread-badge"
            className="absolute -right-0.5 -top-0.5 flex min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-[18px] text-primary-foreground shadow-sm"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </Button>

      {open ? (
        <div
          role="dialog"
          aria-label={t("title")}
          data-testid="notification-popover"
          className={cn(
            "fixed left-3 right-3 top-16 z-50 mx-auto w-auto max-w-[420px] rounded-2xl border border-border bg-card shadow-2xl shadow-black/40 overflow-hidden",
            "md:absolute md:left-auto md:right-0 md:top-full md:mx-0 md:mt-2 md:w-[380px] md:max-w-[calc(100vw-2rem)]"
          )}
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-foreground">
                {t("title")}
              </h2>
              {unreadCount > 0 ? (
                <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
                  {t("unreadCount", { count: unreadCount })}
                </span>
              ) : null}
            </div>
            {unreadCount > 0 ? (
              <button
                type="button"
                disabled={markingAll}
                onClick={() => void handleMarkAllRead()}
                data-testid="notification-mark-all-read"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline disabled:opacity-50"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span>{t("markAllRead")}</span>
              </button>
            ) : null}
          </div>

          {feedback ? (
            <div
              data-testid="notification-feedback"
              className="flex items-center gap-2 border-b border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-300"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{feedback}</span>
            </div>
          ) : null}

          <div className="max-h-[min(60vh,380px)] overflow-y-auto p-3 space-y-2">
            {loading && items.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                {t("loading")}
              </p>
            ) : items.length === 0 ? (
              <div className="py-6 text-center space-y-1">
                <p className="text-sm font-medium text-foreground">
                  {t("emptyTitle")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("emptySubtitle")}
                </p>
              </div>
            ) : (
              items.map((item) => (
                <NotificationItem
                  key={item.id}
                  notification={item}
                  compact
                  onMarkRead={handleMarkRead}
                  onActionComplete={handleActionComplete}
                  onNavigate={() => setOpen(false)}
                />
              ))
            )}
          </div>

          <div className="border-t border-border bg-muted px-4 py-2.5 text-center">
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              data-testid="notification-view-all"
              className="text-xs font-semibold text-primary hover:underline"
            >
              {t("viewAll")}
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
