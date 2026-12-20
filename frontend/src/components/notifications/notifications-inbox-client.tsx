"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck, CheckCircle2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TactileButton } from "@/components/shared/tactile-button";
import { MascotLottie } from "@/components/shared/mascot-lottie";
import { getApiBaseUrl } from "@/lib/api/config";
import { NotificationItem } from "./notification-item";
import {
  dispatchNotificationsUpdated,
  NOTIFICATIONS_UPDATED_EVENT,
  type ListNotificationsResponse,
  type NotificationView
} from "./notification-types";

type NotificationsInboxClientProps = {
  hasClerk?: boolean | undefined;
};

export function NotificationsInboxClient({
  hasClerk = false
}: NotificationsInboxClientProps) {
  const t = useTranslations("notifications");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();

  const [filter, setFilter] = useState<"ALL" | "UNREAD">("ALL");
  const [items, setItems] = useState<NotificationView[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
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

  const loadPage = useCallback(
    async (targetPage: number, targetFilter: "ALL" | "UNREAD", append: boolean) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      try {
        const headers = await buildHeaders();
        if (!headers) return;
        const unreadOnly = targetFilter === "UNREAD" ? "true" : "false";
        const res = await fetch(
          `${getApiBaseUrl()}/notifications?unreadOnly=${unreadOnly}&page=${targetPage}&limit=20`,
          { headers, cache: "no-store" }
        );
        if (!res.ok) return;
        const data = (await res.json()) as ListNotificationsResponse;
        setItems((prev) =>
          append ? [...prev, ...(data.items ?? [])] : (data.items ?? [])
        );
        setUnreadCount(data.unreadCount ?? 0);
        setTotal(data.total ?? 0);
        setPage(data.page ?? targetPage);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [buildHeaders]
  );

  useEffect(() => {
    void loadPage(1, filter, false);
  }, [filter, loadPage]);

  useEffect(() => {
    const handleUpdated = () => {
      void loadPage(1, filter, false);
    };
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handleUpdated);
    return () => {
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, handleUpdated);
    };
  }, [filter, loadPage]);

  const handleMarkRead = async (id: string) => {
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
    if (filter === "UNREAD") {
      setItems((prev) => prev.filter((item) => item.id !== id));
      setTotal((prev) => Math.max(0, prev - 1));
    } else {
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...updated } : item))
      );
    }
    setUnreadCount((prev) => Math.max(0, prev - 1));
    dispatchNotificationsUpdated();
  };

  const handleDelete = async (id: string) => {
    const headers = await buildHeaders();
    if (!headers) return;
    const target = items.find((item) => item.id === id);
    const res = await fetch(
      `${getApiBaseUrl()}/notifications/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers
      }
    );
    if (!res.ok) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
    setTotal((prev) => Math.max(0, prev - 1));
    if (target && target.readAt === null) {
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
    dispatchNotificationsUpdated();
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
      if (filter === "UNREAD") {
        setItems([]);
        setTotal(0);
      } else {
        setItems((prev) =>
          prev.map((item) =>
            item.readAt ? item : { ...item, readAt: nowIso }
          )
        );
      }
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
    if (filter === "UNREAD") {
      setItems((prev) => prev.filter((item) => item.id !== target.id));
      setTotal((prev) => Math.max(0, prev - 1));
    } else {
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
    }
    if (target.readAt === null) {
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
    setFeedback(feedbackMessage);
  };

  return (
    <div className="space-y-6" data-testid="notifications-inbox">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-brand-lime [.light_&]:text-brand-lime-ink" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {t("title")}
            </h1>
            {unreadCount > 0 ? (
              <Badge variant="default">{t("unreadCount", { count: unreadCount })}</Badge>
            ) : null}
          </div>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-card p-1">
            <button
              type="button"
              onClick={() => setFilter("ALL")}
              data-testid="notifications-filter-all"
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === "ALL"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("filterAll")}
            </button>
            <button
              type="button"
              onClick={() => setFilter("UNREAD")}
              data-testid="notifications-filter-unread"
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === "UNREAD"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("filterUnread")}
            </button>
          </div>

          {unreadCount > 0 ? (
            <TactileButton
              type="button"
              tone="slate"
              size="sm"
              disabled={markingAll}
              onClick={() => void handleMarkAllRead()}
              data-testid="notifications-inbox-mark-all-read"
              className="gap-1.5"
            >
              <CheckCheck className="h-4 w-4" />
              <span>{t("markAllRead")}</span>
            </TactileButton>
          ) : null}
        </div>
      </div>

      {feedback ? (
        <div
          data-testid="notification-feedback"
          className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-300"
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

      {loading ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          {t("loading")}
        </Card>
      ) : items.length === 0 ? (
        <Card className="p-10 text-center space-y-3 bg-card" data-testid="notifications-empty">
          <div className="mx-auto flex justify-center">
            <MascotLottie
              variant="emptyTable"
              alt={filter === "UNREAD" ? t("emptyUnreadTitle") : t("emptyTitle")}
              className="h-24 w-24"
            />
          </div>
          <p className="font-heading text-base font-semibold text-foreground">
            {filter === "UNREAD" ? t("emptyUnreadTitle") : t("emptyTitle")}
          </p>
          <p className="text-sm text-muted-foreground">
            {filter === "UNREAD" ? t("emptyUnreadSubtitle") : t("emptySubtitle")}
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <NotificationItem
              key={item.id}
              notification={item}
              onMarkRead={handleMarkRead}
              onDelete={handleDelete}
              onActionComplete={handleActionComplete}
            />
          ))}

          {items.length < total ? (
            <div className="pt-2 text-center">
              <Button
                type="button"
                variant="outline"
                disabled={loadingMore}
                onClick={() => void loadPage(page + 1, filter, true)}
              >
                {loadingMore ? t("loading") : t("loadMore")}
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
