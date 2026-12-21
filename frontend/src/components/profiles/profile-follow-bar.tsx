"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Loader2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
import type { FollowListItem } from "./profile-types";

type FollowTab = "followers" | "following";

type ProfileFollowBarProps = {
  username: string;
  initialFollowersCount: number;
  initialFollowingCount: number;
  initialIsFollowing?: boolean;
  isOwnProfile?: boolean;
  showFollowButton?: boolean;
  className?: string;
};

export function ProfileFollowBar({
  username,
  initialFollowersCount,
  initialFollowingCount,
  initialIsFollowing = false,
  isOwnProfile,
  showFollowButton = true,
  className
}: ProfileFollowBarProps) {
  const t = useTranslations("profiles.follow");
  const locale = useLocale();
  const router = useRouter();
  const getToken = useOptionalAuthToken();

  const [isOwn, setIsOwn] = useState<boolean>(Boolean(isOwnProfile));
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(
    Boolean(isOwnProfile)
  );
  const [isFollowing, setIsFollowing] = useState<boolean>(initialIsFollowing);
  const [followersCount, setFollowersCount] = useState<number>(
    initialFollowersCount
  );
  const [followingCount, setFollowingCount] = useState<number>(
    initialFollowingCount
  );
  const [isTogglingFollow, setIsTogglingFollow] = useState(false);

  const [openTab, setOpenTab] = useState<FollowTab | null>(null);
  const [items, setItems] = useState<FollowListItem[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [busyRowUsername, setBusyRowUsername] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setFollowersCount(initialFollowersCount);
    setFollowingCount(initialFollowingCount);
    setIsFollowing(initialIsFollowing);
  }, [initialFollowersCount, initialFollowingCount, initialIsFollowing]);

  useEffect(() => {
    if (isOwnProfile === true) {
      setIsOwn(true);
      setIsAuthenticated(true);
      return;
    }

    let active = true;
    async function detectViewerOwnership() {
      try {
        const token = await getToken();
        if (!token && !active) return;

        const headers: Record<string, string> = {};
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const res = await fetch(`${getApiBaseUrl()}/profiles/me`, {
          headers,
          cache: "no-store"
        });
        if (!active) return;

        if (res.ok) {
          setIsAuthenticated(true);
          const own = (await res.json()) as { username?: string };
          if (own.username?.toLowerCase() === username.toLowerCase()) {
            setIsOwn(true);
          }
        } else {
          setIsAuthenticated(Boolean(token));
        }
      } catch {
        // Anonymous visitor
      }
    }

    void detectViewerOwnership();
    return () => {
      active = false;
    };
  }, [getToken, isOwnProfile, username]);

  const loadFollowList = useCallback(
    async (tab: FollowTab) => {
      setIsLoadingList(true);
      setErrorMessage(null);
      try {
        const token = await getToken();
        const headers: Record<string, string> = {};
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const endpoint =
          tab === "followers"
            ? `${getApiBaseUrl()}/profiles/${encodeURIComponent(username)}/followers`
            : `${getApiBaseUrl()}/profiles/${encodeURIComponent(username)}/following`;

        const res = await fetch(endpoint, { headers, cache: "no-store" });
        if (!res.ok) {
          setErrorMessage(t("errorGeneric"));
          setItems([]);
          return;
        }

        const data = (await res.json()) as {
          items?: FollowListItem[];
          total?: number;
        };
        setItems(data.items ?? []);
      } catch {
        setErrorMessage(t("errorGeneric"));
        setItems([]);
      } finally {
        setIsLoadingList(false);
      }
    },
    [getToken, t, username]
  );

  useEffect(() => {
    if (!openTab) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenTab(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [openTab]);

  function handleOpenModal(tab: FollowTab) {
    setOpenTab(tab);
    void loadFollowList(tab);
  }

  async function handleToggleFollowTarget() {
    setIsTogglingFollow(true);
    setErrorMessage(null);

    try {
      const token = await getToken();
      if (!token && !isAuthenticated) {
        const redirectUrl = encodeURIComponent(
          `/${locale}/profiles/${encodeURIComponent(username)}`
        );
        router.push(`/sign-up?redirect_url=${redirectUrl}`);
        return;
      }

      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const method = isFollowing ? "DELETE" : "POST";
      const res = await fetch(
        `${getApiBaseUrl()}/profiles/${encodeURIComponent(username)}/follow`,
        { method, headers }
      );

      if (res.status === 401) {
        const redirectUrl = encodeURIComponent(
          `/${locale}/profiles/${encodeURIComponent(username)}`
        );
        router.push(`/sign-up?redirect_url=${redirectUrl}`);
        return;
      }

      if (!res.ok) {
        setErrorMessage(t("errorGeneric"));
        return;
      }

      const data = (await res.json()) as {
        following: boolean;
        followersCount: number;
        followingCount: number;
      };
      setIsFollowing(data.following);
      setFollowersCount(data.followersCount);
      setFollowingCount(data.followingCount);
    } catch {
      setErrorMessage(t("errorGeneric"));
    } finally {
      setIsTogglingFollow(false);
    }
  }

  async function handleRemoveFollower(followerUsername: string) {
    setBusyRowUsername(followerUsername);
    setErrorMessage(null);
    try {
      const token = await getToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetch(
        `${getApiBaseUrl()}/profiles/me/followers/${encodeURIComponent(followerUsername)}`,
        { method: "DELETE", headers }
      );
      if (!res.ok) {
        setErrorMessage(t("errorGeneric"));
        return;
      }

      const data = (await res.json()) as {
        followersCount: number;
        followingCount: number;
      };
      setFollowersCount(data.followersCount);
      setFollowingCount(data.followingCount);
      setItems((prev) =>
        prev.filter((item) => item.username !== followerUsername)
      );
    } catch {
      setErrorMessage(t("errorGeneric"));
    } finally {
      setBusyRowUsername(null);
    }
  }

  async function handleToggleFollowRow(row: FollowListItem) {
    setBusyRowUsername(row.username);
    setErrorMessage(null);
    try {
      const token = await getToken();
      if (!token && !isAuthenticated) {
        router.push("/sign-in");
        return;
      }

      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const method = row.isFollowing ? "DELETE" : "POST";
      const res = await fetch(
        `${getApiBaseUrl()}/profiles/${encodeURIComponent(row.username)}/follow`,
        { method, headers }
      );
      if (!res.ok) {
        setErrorMessage(t("errorGeneric"));
        return;
      }

      if (isOwn && openTab === "following" && row.isFollowing) {
        setItems((prev) => prev.filter((item) => item.username !== row.username));
        setFollowingCount((count) => Math.max(0, count - 1));
      } else {
        setItems((prev) =>
          prev.map((item) =>
            item.username === row.username
              ? { ...item, isFollowing: !row.isFollowing }
              : item
          )
        );
      }
    } catch {
      setErrorMessage(t("errorGeneric"));
    } finally {
      setBusyRowUsername(null);
    }
  }

  return (
    <>
      <div className={cn("mt-3 flex flex-wrap items-center gap-3", className)}>
        {!isOwn && showFollowButton ? (
          <Button
            type="button"
            size="sm"
            variant={isFollowing ? "outline" : "default"}
            disabled={isTogglingFollow}
            onClick={handleToggleFollowTarget}
            className="gap-1.5"
            data-testid="profile-follow-toggle-btn"
          >
            {isTogglingFollow ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isFollowing ? (
              <UserCheck className="h-3.5 w-3.5" />
            ) : (
              <UserPlus className="h-3.5 w-3.5" />
            )}
            <span>{isFollowing ? t("unfollow") : t("follow")}</span>
          </Button>
        ) : null}

        <div className="inline-flex items-center gap-1.5 text-muted-foreground text-sm">
          <Users className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
          <button
            type="button"
            onClick={() => handleOpenModal("followers")}
            data-testid="profile-followers-count-btn"
            className="transition-colors hover:text-foreground"
          >
            <strong className="font-semibold text-foreground">
              {followersCount}
            </strong>{" "}
            {t("followers")}
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => handleOpenModal("following")}
            data-testid="profile-following-count-btn"
            className="transition-colors hover:text-foreground"
          >
            <strong className="font-semibold text-foreground">
              {followingCount}
            </strong>{" "}
            {t("following")}
          </button>
        </div>
      </div>

      {errorMessage && !openTab ? (
        <p className="mt-2 text-destructive text-xs">{errorMessage}</p>
      ) : null}

      {openTab ? createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            openTab === "followers" ? t("followersTitle") : t("followingTitle")
          }
          data-testid="profile-follow-modal"
          onClick={() => setOpenTab(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <Card
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[80vh] w-full max-w-md flex-col overflow-hidden border-border shadow-2xl"
          >
            {/* Modal Header with Tab Switcher */}
            <div className="flex items-center justify-between border-border border-b px-4 py-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOpenTab("followers");
                    void loadFollowList("followers");
                  }}
                  data-testid="follow-modal-tab-followers"
                  className={cn(
                    "rounded-lg px-3 py-1.5 font-medium text-sm transition-colors",
                    openTab === "followers"
                      ? "bg-primary/15 text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t("followersTitle")} ({followersCount})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenTab("following");
                    void loadFollowList("following");
                  }}
                  data-testid="follow-modal-tab-following"
                  className={cn(
                    "rounded-lg px-3 py-1.5 font-medium text-sm transition-colors",
                    openTab === "following"
                      ? "bg-primary/15 text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t("followingTitle")} ({followingCount})
                </button>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("close")}
                onClick={() => setOpenTab(null)}
                data-testid="follow-modal-close-btn"
                className="h-8 w-8"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4">
              {errorMessage ? (
                <p className="mb-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-destructive text-xs">
                  {errorMessage}
                </p>
              ) : null}

              {isLoadingList ? (
                <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground text-sm">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t("loading")}</span>
                </div>
              ) : items.length === 0 ? (
                <p className="py-10 text-center text-muted-foreground text-sm">
                  {openTab === "followers" ? t("noFollowers") : t("noFollowing")}
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {items.map((item) => {
                    const displayName =
                      item.fullName?.trim() || `@${item.username}`;
                    const isBusy = busyRowUsername === item.username;

                    return (
                      <li
                        key={item.username}
                        data-testid={`follow-modal-row-${item.username}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted px-3 py-2.5 transition-colors hover:border-primary/40"
                      >
                        <Link
                          href={`/profiles/${encodeURIComponent(item.username)}`}
                          onClick={() => setOpenTab(null)}
                          data-testid={`follow-modal-link-${item.username}`}
                          className="flex min-w-0 flex-1 items-center gap-3"
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-primary/25 bg-primary/15 font-semibold text-primary text-sm">
                            {item.avatarUrl ? (
                              <img
                                src={item.avatarUrl}
                                alt={displayName}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              displayName.charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground text-sm">
                              {displayName}
                            </p>
                            <p className="truncate text-muted-foreground text-xs">
                              @{item.username}
                            </p>
                          </div>
                        </Link>

                        {isOwn && openTab === "followers" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isBusy}
                            onClick={() => handleRemoveFollower(item.username)}
                            className="shrink-0 gap-1 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            data-testid={`follow-modal-remove-${item.username}`}
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <UserMinus className="h-3.5 w-3.5" />
                            )}
                            <span>{t("removeFollower")}</span>
                          </Button>
                        ) : isAuthenticated && !item.isSelf ? (
                          <Button
                            type="button"
                            size="sm"
                            variant={item.isFollowing ? "outline" : "default"}
                            disabled={isBusy}
                            onClick={() => handleToggleFollowRow(item)}
                            className="shrink-0"
                            data-testid={`follow-modal-toggle-${item.username}`}
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : item.isFollowing ? (
                              t("unfollow")
                            ) : (
                              t("follow")
                            )}
                          </Button>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Card>
        </div>,
        document.body
      ) : null}
    </>
  );
}
