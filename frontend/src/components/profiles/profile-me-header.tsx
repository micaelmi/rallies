"use client";

import { useEffect, useRef, useState } from "react";
import { useClerk, useUser } from "@clerk/nextjs";
import {
  Camera,
  Coins,
  Eye,
  Lock,
  Sparkles,
  UserCog
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { PlayerFallbackAvatar } from "@/components/shared/sport-svgs";
import { tactileButtonClasses } from "@/components/shared/tactile-button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getApiBaseUrl } from "@/lib/api/config";
import { ProfileFollowBar } from "./profile-follow-bar";
import {
  getMissingCompletionFields,
  type OwnProfileData
} from "./profile-types";

const isClerkConfigured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

type ProfileMeHeaderProps = {
  profile: OwnProfileData;
  initialClerkAvatarUrl?: string | null;
  coinsAwardedJustNow?: number;
};

type HeaderInnerProps = ProfileMeHeaderProps & {
  clerkAvatarUrl: string | null;
  onOpenManageAccount?: () => void;
};

function ProfileMeHeaderInner({
  profile,
  initialClerkAvatarUrl,
  coinsAwardedJustNow = 0,
  clerkAvatarUrl,
  onOpenManageAccount
}: HeaderInnerProps) {
  const t = useTranslations("profiles.me");
  const tPub = useTranslations("profiles.public");
  const tEnums = useTranslations("profiles.enums");
  const tEdit = useTranslations("profiles.edit");
  const tApp = useTranslations("appHome");
  const getToken = useOptionalAuthToken();

  const [syncedAvatar, setSyncedAvatar] = useState<string | null>(
    clerkAvatarUrl ?? initialClerkAvatarUrl ?? profile.avatarUrl
  );
  const lastSyncAvatarRef = useRef<string>("");

  useEffect(() => {
    const nextAvatar = clerkAvatarUrl ?? initialClerkAvatarUrl ?? profile.avatarUrl ?? null;

    setSyncedAvatar(nextAvatar);

    if (!isClerkConfigured || !nextAvatar) {
      return;
    }

    if (
      nextAvatar === (profile.avatarUrl ?? null) ||
      nextAvatar === lastSyncAvatarRef.current
    ) {
      return;
    }

    lastSyncAvatarRef.current = nextAvatar;
    let active = true;

    async function syncClerkAvatar() {
      try {
        const token = await getToken();
        if (!token || !active) return;

        await fetch(`${getApiBaseUrl()}/identity/me/sync`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            avatarUrl: nextAvatar
          })
        });
      } catch {
        // Non-blocking background sync
      }
    }

    void syncClerkAvatar();
    return () => {
      active = false;
    };
  }, [
    clerkAvatarUrl,
    getToken,
    initialClerkAvatarUrl,
    profile.avatarUrl
  ]);

  const locationStr = [profile.city, profile.state, profile.country]
    .filter(Boolean)
    .join(", ");

  const displayName = profile.fullName?.trim() || `@${profile.username}`;
  const missingFields = getMissingCompletionFields(profile);
  const missingFieldLabels: Record<string, string> = {
    username: tEdit("usernameLabel"),
    country: tEdit("countryLabel"),
    gripStyle: tEdit("gripStyleLabel"),
    dominantHand: tEdit("dominantHandLabel"),
    playStyle: tEdit("playStyleLabel"),
    category: tEdit("categoryLabel"),
    rating: tEdit("ratingsTitle")
  };

  return (
    <div className="space-y-4">
      <Card className="relative overflow-hidden border-t-2 border-t-amber-400/75 p-6 sm:p-8">
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-center gap-5">
            {onOpenManageAccount ? (
              <button
                type="button"
                onClick={onOpenManageAccount}
                title={t("manageAccountHint")}
                aria-label={t("manageAccountHint")}
                data-testid="profile-me-avatar-trigger"
                className="group relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400/70 bg-background shadow-lg transition hover:ring-2 hover:ring-primary sm:h-24 sm:w-24"
              >
                {syncedAvatar ? (
                  <img
                    src={syncedAvatar}
                    alt={displayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <PlayerFallbackAvatar
                    playStyle={profile.playStyle}
                    gripStyle={profile.gripStyle}
                  />
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                  <Camera className="h-5 w-5 text-white" />
                </span>
              </button>
            ) : (
              <div
                className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400/70 bg-background shadow-lg sm:h-24 sm:w-24"
                data-testid="profile-me-avatar-static"
              >
                {syncedAvatar ? (
                  <img
                    src={syncedAvatar}
                    alt={displayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <PlayerFallbackAvatar
                    playStyle={profile.playStyle}
                    gripStyle={profile.gripStyle}
                  />
                )}
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-bold text-foreground text-2xl tracking-tight sm:text-3xl">
                  {displayName}
                </h1>
                <Badge variant="success">{profile.status}</Badge>
                <Badge variant="outline" className="gap-1">
                  {profile.visibility === "CLUB_MATES" ? (
                    <Lock className="h-3 w-3 text-amber-500" />
                  ) : (
                    <Eye className="h-3 w-3 text-primary" />
                  )}
                  <span>{tEnums(`visibility.${profile.visibility}`)}</span>
                </Badge>
              </div>
              <p className="mt-1 font-medium text-primary text-sm">
                @{profile.username}
              </p>
              {locationStr && (
                <p className="mt-1 text-muted-foreground text-sm">{locationStr}</p>
              )}
              <ProfileFollowBar
                username={profile.username}
                initialFollowersCount={profile.followersCount ?? 0}
                initialFollowingCount={profile.followingCount ?? 0}
                isOwnProfile={true}
                showFollowButton={false}
              />
              {onOpenManageAccount && (
                <button
                  type="button"
                  onClick={onOpenManageAccount}
                  className="mt-2 inline-flex items-center gap-1.5 text-primary text-xs hover:underline"
                >
                  <UserCog className="h-3.5 w-3.5" />
                  <span>{t("manageAccountHint")}</span>
                </button>
              )}
            </div>
          </div>

          <Link
            href={`/profiles/${encodeURIComponent(profile.username)}`}
            className={tactileButtonClasses("blue", "default")}
          >
            {tApp("viewPublicProfile")}
          </Link>
        </div>

        <div className="relative z-10 mt-6 border-t border-border pt-5">
          <h2 className="font-semibold text-muted-foreground text-xs uppercase tracking-wider">
            {tPub("bio")}
          </h2>
          <p className="mt-2 whitespace-pre-wrap text-foreground/90 text-sm leading-relaxed">
            {profile.description?.trim() || tPub("noBio")}
          </p>
        </div>
      </Card>

      {coinsAwardedJustNow > 0 ? (
        <div
          className="flex items-start gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-emerald-700 text-sm dark:text-emerald-300"
          data-testid="profile-reward-just-awarded"
        >
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
          <p className="font-medium">{t("rewardJustAwardedToast")}</p>
        </div>
      ) : null}

      {!profile.completionRewardGrantedAt ? (
        <Card
          className="flex flex-col gap-2 border-amber-500/45 bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          data-testid="profile-reward-pending"
        >
          <div className="flex items-start gap-3">
            <Coins className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
            <div>
              <p className="font-semibold text-foreground text-sm">
                {t("rewardPendingTitle")}
              </p>
              <p className="text-muted-foreground text-xs">
                {t("rewardPendingDescription")}
              </p>
            </div>
          </div>
          {missingFields.length > 0 && (
            <div className="flex flex-wrap gap-1.5 sm:max-w-xs sm:justify-end">
              {missingFields.map((field) => (
                <Badge key={field} variant="outline" className="text-xs">
                  {missingFieldLabels[field]}
                </Badge>
              ))}
            </div>
          )}
        </Card>
      ) : null}
    </div>
  );
}

function ClerkProfileMeHeader(props: ProfileMeHeaderProps) {
  const { user } = useUser();
  const clerk = useClerk();

  return (
    <ProfileMeHeaderInner
      {...props}
      clerkAvatarUrl={user?.imageUrl ?? null}
      onOpenManageAccount={() => clerk.openUserProfile()}
    />
  );
}

export function ProfileMeHeader(props: ProfileMeHeaderProps) {
  if (isClerkConfigured) {
    return <ClerkProfileMeHeader {...props} />;
  }

  return (
    <ProfileMeHeaderInner
      {...props}
      clerkAvatarUrl={null}
    />
  );
}
