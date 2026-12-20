"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  ChevronUp,
  Globe,
  Lock,
  Megaphone,
  Pencil,
  Pin,
  PinOff,
  Trash2
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
import { ClubImageUpload } from "./club-image-upload";
import type {
  AnnouncementFilterStatus,
  AnnouncementVisibility,
  ClubAnnouncementView,
  ListClubAnnouncementsResponseView
} from "./club-types";

type ClubAnnouncementsPanelProps = {
  clubId: string;
  canManage: boolean;
  isActiveMember: boolean;
  highlightedAnnouncementId?: string | null;
  onPinnedChange?: (pinned: ClubAnnouncementView | null) => void;
};

function renderLinkedContent(text: string): React.ReactNode[] {
  const urlRegex = /(https?:\/\/[^\s<]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, idx) => {
    if (!/^https?:\/\//.test(part)) {
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    }
    const match = part.match(/^(https?:\/\/[^\s<]+?)([.,!?;:)\]]*)$/);
    const href = match?.[1] ?? part;
    const trailing = match?.[2] ?? "";
    return (
      <React.Fragment key={idx}>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline underline-offset-2 hover:text-primary/80 break-all"
        >
          {href}
        </a>
        {trailing}
      </React.Fragment>
    );
  });
}

export const ClubAnnouncementsPanel: React.FC<ClubAnnouncementsPanelProps> = ({
  clubId,
  canManage,
  isActiveMember,
  highlightedAnnouncementId,
  onPinnedChange
}) => {
  const t = useTranslations("clubs.announcements");
  const locale = useLocale();
  const getToken = useOptionalAuthToken();
  const [isComposerOpen, setIsComposerOpen] = useState(false);

  const [items, setItems] = useState<ClubAnnouncementView[]>([]);
  const [statusFilter, setStatusFilter] =
    useState<AnnouncementFilterStatus>("PUBLISHED");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Composer state
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [visibility, setVisibility] =
    useState<AnnouncementVisibility>("MEMBERS_ONLY");
  const [isPinned, setIsPinned] = useState(false);
  const [notifyMembers, setNotifyMembers] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Inline editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editImageUrl, setEditImageUrl] = useState("");
  const [editVisibility, setEditVisibility] =
    useState<AnnouncementVisibility>("MEMBERS_ONLY");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const resolveErrorMessage = useCallback(
    (status: number, code?: string) => {
      if (status === 409 || code === "CLUB_ANNOUNCEMENT_PIN_LIMIT_REACHED") {
        return t("errorPinLimit");
      }
      if (status === 429 || code === "CLUB_ANNOUNCEMENT_RATE_LIMIT_EXCEEDED") {
        return t("errorRateLimit");
      }
      return t("errorGeneric");
    },
    [t]
  );

  const loadAnnouncements = useCallback(async () => {
    setIsLoading(true);
    try {
      const token = await getToken();
      const filterToFetch = canManage ? statusFilter : "PUBLISHED";
      const res = await fetch(
        `${getApiBaseUrl()}/clubs/${encodeURIComponent(clubId)}/announcements?status=${filterToFetch}&page=1&limit=20`,
        {
          headers: {
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          cache: "no-store"
        }
      );
      if (!res.ok) return;
      const data = (await res.json()) as ListClubAnnouncementsResponseView;
      setItems(data.items ?? []);
      if (filterToFetch === "PUBLISHED" && onPinnedChange) {
        const firstPinned =
          (data.items ?? []).find(
            (item) => item.status === "PUBLISHED" && item.isPinned
          ) ?? null;
        onPinnedChange(firstPinned);
      }
    } finally {
      setIsLoading(false);
    }
  }, [canManage, clubId, getToken, locale, onPinnedChange, statusFilter]);

  useEffect(() => {
    void loadAnnouncements();
  }, [loadAnnouncements, isActiveMember]);

  useEffect(() => {
    if (!highlightedAnnouncementId || items.length === 0) return;
    const el = document.querySelector(
      `[data-testid="announcement-card-${highlightedAnnouncementId}"]`
    );
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightedAnnouncementId, items]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/clubs/${encodeURIComponent(clubId)}/announcements`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            title: title.trim(),
            content: content.trim(),
            visibility,
            imageUrl: imageUrl.trim() || null,
            isPinned,
            notifyMembers
          })
        }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: { code?: string };
        } | null;
        setErrorMsg(resolveErrorMessage(res.status, err?.error?.code));
        return;
      }

      setTitle("");
      setContent("");
      setImageUrl("");
      setVisibility("MEMBERS_ONLY");
      setIsPinned(false);
      setNotifyMembers(true);
      setStatusFilter("PUBLISHED");
      setSuccessMsg(t("createdSuccess"));
      setIsComposerOpen(false);
      await loadAnnouncements();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePatch = async (
    announcementId: string,
    payload: Record<string, unknown>
  ) => {
    setBusyId(announcementId);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/clubs/${encodeURIComponent(clubId)}/announcements/${encodeURIComponent(announcementId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify(payload)
        }
      );
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: { code?: string };
        } | null;
        setErrorMsg(resolveErrorMessage(res.status, err?.error?.code));
        return;
      }
      setEditingId(null);
      setSuccessMsg(t("updatedSuccess"));
      await loadAnnouncements();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (announcementId: string) => {
    setBusyId(announcementId);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const token = await getToken();
      const res = await fetch(
        `${getApiBaseUrl()}/clubs/${encodeURIComponent(clubId)}/announcements/${encodeURIComponent(announcementId)}`,
        {
          method: "DELETE",
          headers: {
            "x-locale": locale,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          }
        }
      );
      if (!res.ok) {
        setErrorMsg(t("errorGeneric"));
        return;
      }
      setConfirmDeleteId(null);
      setSuccessMsg(t("deletedSuccess"));
      await loadAnnouncements();
    } finally {
      setBusyId(null);
    }
  };

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short"
  });

  return (
    <div className="space-y-6" data-testid="club-announcements-panel">
      {canManage ? (
        <Card
          className="overflow-hidden border-primary/25 p-4 sm:p-6"
          data-testid="club-announcement-composer"
        >
          <button
            type="button"
            onClick={() => setIsComposerOpen((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 text-left font-semibold text-base text-foreground"
            aria-expanded={isComposerOpen}
            data-testid="announcement-composer-toggle"
          >
            <span className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
              <span>{t("newAnnouncementTitle")}</span>
            </span>
            {isComposerOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
            )}
          </button>

          {isComposerOpen ? (
          <form onSubmit={handleCreate} className="mt-4 space-y-4">

            <div className="space-y-1.5">
              <label className="font-medium text-xs text-muted-foreground">
                {t("titleLabel")}
              </label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={160}
                placeholder={t("titlePlaceholder")}
                required
                data-testid="announcement-title-input"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-medium text-xs text-muted-foreground">
                {t("contentLabel")}
              </label>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={4}
                maxLength={5000}
                placeholder={t("contentPlaceholder")}
                required
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                data-testid="announcement-content-input"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-medium text-xs text-muted-foreground">
                {t("imageLabel")}
              </label>
              <ClubImageUpload
                endpoint="clubAnnouncement"
                value={imageUrl}
                onChange={setImageUrl}
                previewVariant="banner"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="font-medium text-xs text-muted-foreground">
                  {t("visibilityLabel")}
                </label>
                <select
                  value={visibility}
                  onChange={(e) =>
                    setVisibility(e.target.value as AnnouncementVisibility)
                  }
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                  data-testid="announcement-visibility-select"
                >
                  <option value="MEMBERS_ONLY">
                    {t("visibilityMembersOnly")}
                  </option>
                  <option value="PUBLIC">{t("visibilityPublic")}</option>
                </select>
                <p className="text-[11px] text-muted-foreground">
                  {visibility === "PUBLIC"
                    ? t("visibilityPublicHint")
                    : t("visibilityMembersHint")}
                </p>
              </div>

              <div className="flex flex-col justify-center gap-2.5 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.target.checked)}
                    data-testid="announcement-pin-checkbox"
                  />
                  <span>{t("pinCheckbox")}</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
                  <input
                    type="checkbox"
                    checked={notifyMembers}
                    onChange={(e) => setNotifyMembers(e.target.checked)}
                    data-testid="announcement-notify-checkbox"
                  />
                  <span>{t("notifyCheckbox")}</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsComposerOpen(false)}
                disabled={isSubmitting}
              >
                {t("cancelCta")}
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || !title.trim() || !content.trim()}
                data-testid="announcement-submit-btn"
              >
                {isSubmitting ? t("creatingCta") : t("createCta")}
              </Button>
            </div>
          </form>
          ) : null}
        </Card>
      ) : null}

      {errorMsg ? (
        <p
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
          data-testid="announcement-error"
        >
          {errorMsg}
        </p>
      ) : null}

      {successMsg ? (
        <p
          className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-400"
          data-testid="announcement-success"
        >
          {successMsg}
        </p>
      ) : null}

      <Card className="p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-lg text-foreground">{t("title")}</h2>
            <p className="text-xs text-muted-foreground">{t("subtitle")}</p>
          </div>

          {canManage ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={statusFilter === "PUBLISHED" ? "default" : "outline"}
                onClick={() => setStatusFilter("PUBLISHED")}
                data-testid="announcement-filter-published"
              >
                {t("filterPublished")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={statusFilter === "ARCHIVED" ? "default" : "outline"}
                onClick={() => setStatusFilter("ARCHIVED")}
                data-testid="announcement-filter-archived"
              >
                {t("filterArchived")}
              </Button>
            </div>
          ) : null}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            <div className="h-24 animate-pulse rounded-xl bg-muted/40" />
            <div className="h-24 animate-pulse rounded-xl bg-muted/40" />
          </div>
        ) : items.length === 0 ? (
          <p
            className="py-6 text-center text-sm text-muted-foreground italic"
            data-testid="club-announcements-empty"
          >
            {statusFilter === "ARCHIVED"
              ? t("emptyArchived")
              : isActiveMember || canManage
                ? t("emptyPublished")
                : t("emptyVisitor")}
          </p>
        ) : (
          <div className="space-y-4">
            {items.map((item) => {
              const isHighlighted = highlightedAnnouncementId === item.id;
              const isEditingThis = editingId === item.id;
              const authorLabel =
                item.author.fullName ??
                (item.author.username ? `@${item.author.username}` : "Club Admin");

              return (
                <div
                  key={item.id}
                  data-testid={`announcement-card-${item.id}`}
                  className={cn(
                    "space-y-3 rounded-xl border p-4 transition-colors",
                    isHighlighted
                      ? "border-primary bg-card ring-2 ring-primary/40"
                      : item.isPinned
                        ? "border-primary/40 bg-card"
                        : "border-border bg-muted"
                  )}
                >
                  {isEditingThis ? (
                    <div className="space-y-3">
                      <Input
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        maxLength={160}
                        data-testid={`announcement-edit-title-${item.id}`}
                      />
                      <textarea
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        rows={3}
                        maxLength={5000}
                        className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                        data-testid={`announcement-edit-content-${item.id}`}
                      />
                      <ClubImageUpload
                        endpoint="clubAnnouncement"
                        value={editImageUrl}
                        onChange={setEditImageUrl}
                        previewVariant="banner"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <select
                          value={editVisibility}
                          onChange={(e) =>
                            setEditVisibility(
                              e.target.value as AnnouncementVisibility
                            )
                          }
                          className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                          data-testid={`announcement-edit-visibility-${item.id}`}
                        >
                          <option value="MEMBERS_ONLY">
                            {t("visibilityMembersOnly")}
                          </option>
                          <option value="PUBLIC">{t("visibilityPublic")}</option>
                        </select>

                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingId(null)}
                          >
                            {t("cancelEditCta")}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={
                              busyId === item.id ||
                              !editTitle.trim() ||
                              !editContent.trim()
                            }
                            onClick={() =>
                              void handlePatch(item.id, {
                                title: editTitle.trim(),
                                content: editContent.trim(),
                                imageUrl: editImageUrl.trim() || null,
                                visibility: editVisibility
                              })
                            }
                            data-testid={`announcement-edit-save-${item.id}`}
                          >
                            {t("saveEditCta")}
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <h3 className="font-semibold text-base text-foreground">
                            {item.title}
                          </h3>
                          <p className="text-xs text-muted-foreground">
                            {authorLabel} ·{" "}
                            {dateFormatter.format(new Date(item.createdAt))}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.isPinned ? (
                            <Badge variant="default" className="gap-1 text-xs">
                              <Pin className="h-3 w-3" />
                              {t("pinnedBadge")}
                            </Badge>
                          ) : null}
                          <Badge variant="outline" className="gap-1 text-xs">
                            {item.visibility === "PUBLIC" ? (
                              <>
                                <Globe className="h-3 w-3" />
                                {t("publicBadge")}
                              </>
                            ) : (
                              <>
                                <Lock className="h-3 w-3" />
                                {t("membersOnlyBadge")}
                              </>
                            )}
                          </Badge>
                          {item.status === "ARCHIVED" ? (
                            <Badge variant="secondary" className="text-xs">
                              {t("archivedBadge")}
                            </Badge>
                          ) : null}
                        </div>
                      </div>

                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                        {renderLinkedContent(item.content)}
                      </p>

                      {item.imageUrl ? (
                        <div className="overflow-hidden rounded-lg border border-border bg-background">
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="max-h-96 w-full object-contain"
                          />
                        </div>
                      ) : null}

                      {canManage ? (
                        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/60 pt-2.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={busyId === item.id}
                            onClick={() => {
                              setEditingId(item.id);
                              setEditTitle(item.title);
                              setEditContent(item.content);
                              setEditImageUrl(item.imageUrl ?? "");
                              setEditVisibility(item.visibility);
                            }}
                            data-testid={`announcement-edit-btn-${item.id}`}
                            className="h-7 gap-1 px-2 text-xs"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            {t("editCta")}
                          </Button>

                          {item.status === "PUBLISHED" ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={busyId === item.id}
                              onClick={() =>
                                void handlePatch(item.id, {
                                  isPinned: !item.isPinned
                                })
                              }
                              data-testid={`announcement-pin-btn-${item.id}`}
                              className="h-7 gap-1 px-2 text-xs"
                            >
                              {item.isPinned ? (
                                <>
                                  <PinOff className="h-3.5 w-3.5" />
                                  {t("unpinCta")}
                                </>
                              ) : (
                                <>
                                  <Pin className="h-3.5 w-3.5" />
                                  {t("pinCta")}
                                </>
                              )}
                            </Button>
                          ) : null}

                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={busyId === item.id}
                            onClick={() =>
                              void handlePatch(item.id, {
                                status:
                                  item.status === "PUBLISHED"
                                    ? "ARCHIVED"
                                    : "PUBLISHED"
                              })
                            }
                            data-testid={`announcement-archive-btn-${item.id}`}
                            className="h-7 gap-1 px-2 text-xs"
                          >
                            {item.status === "PUBLISHED" ? (
                              <>
                                <Archive className="h-3.5 w-3.5" />
                                {t("archiveCta")}
                              </>
                            ) : (
                              <>
                                <ArchiveRestore className="h-3.5 w-3.5" />
                                {t("unarchiveCta")}
                              </>
                            )}
                          </Button>

                          {confirmDeleteId === item.id ? (
                            <div className="flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                disabled={busyId === item.id}
                                onClick={() => void handleDelete(item.id)}
                                data-testid={`announcement-confirm-delete-btn-${item.id}`}
                                className="h-7 px-2 text-xs"
                              >
                                {t("confirmDeleteCta")}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setConfirmDeleteId(null)}
                                className="h-7 px-2 text-xs"
                              >
                                {t("cancelEditCta")}
                              </Button>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={busyId === item.id}
                              onClick={() => setConfirmDeleteId(item.id)}
                              data-testid={`announcement-delete-btn-${item.id}`}
                              className="h-7 gap-1 px-2 text-xs text-destructive hover:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              {t("deleteCta")}
                            </Button>
                          )}
                        </div>
                      ) : null}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
