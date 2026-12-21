"use client";

import { useEffect, useRef, useState } from "react";
import { useClerk, useUser } from "@clerk/nextjs";
import {
  Camera,
  Coins,
  Eye,
  Lock,
  MapPin,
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
  onOpenAccountSecurity?: () => void;
};

function ProfileMeHeaderInner({
  profile,
  initialClerkAvatarUrl,
  coinsAwardedJustNow = 0,
  clerkAvatarUrl,
  onOpenManageAccount,
  onOpenAccountSecurity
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
      <Card className="relative overflow-hidden border-t-2 border-t-amber-400/75 p-5 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.12),transparent_70%)]"
        />

        <div className="relative z-10 flex flex-col items-center gap-5 text-center sm:flex-row sm:items-start sm:justify-between sm:text-left">
          <div className="flex w-full flex-col items-center gap-4 sm:w-auto sm:flex-row sm:items-start sm:gap-5">
            {onOpenManageAccount ? (
              <button
                type="button"
                onClick={onOpenManageAccount}
                title={t("manageAccountHint")}
                aria-label={t("manageAccountHint")}
                data-testid="profile-me-avatar-trigger"
                className="group relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <span className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400/80 bg-background shadow-xl ring-4 ring-amber-400/10 transition group-hover:ring-primary/40">
                  {syncedAvatar ? (
                    <img
                      src={syncedAvatar}
                      alt={displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <PlayerFallbackAvatar
                      seed={profile.username}
                      playStyle={profile.playStyle}
                      gripStyle={profile.gripStyle}
                    />
                  )}
                  <span className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                    <Camera className="h-5 w-5 text-white" />
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-card bg-primary text-white shadow-md"
                >
                  <Camera className="h-3.5 w-3.5" />
                </span>
              </button>
            ) : (
              <div
                className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400/80 bg-background shadow-xl ring-4 ring-amber-400/10"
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
                    seed={profile.username}
                    playStyle={profile.playStyle}
                    gripStyle={profile.gripStyle}
                  />
                )}
              </div>
            )}

            <div className="flex min-w-0 flex-col items-center sm:items-start">
              <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {displayName}
              </h1>

              <div className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm sm:justify-start">
                <span className="font-semibold text-primary">
                  @{profile.username}
                </span>
                {locationStr ? (
                  <>
                    <span aria-hidden="true" className="text-muted-foreground/50">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
                      <span>{locationStr}</span>
                    </span>
                  </>
                ) : null}
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <Badge variant="success">{profile.status}</Badge>
                <Badge variant="outline" className="gap-1">
                  {profile.visibility === "CLUB_MATES" ? (
                    <Lock className="h-3 w-3 text-amber-500" />
                  ) : (
                    <Eye className="h-3 w-3 text-brand-lime [.light_&]:text-brand-lime-ink" />
                  )}
                  <span>{tEnums(`visibility.${profile.visibility}`)}</span>
                </Badge>
              </div>

              <ProfileFollowBar
                username={profile.username}
                initialFollowersCount={profile.followersCount ?? 0}
                initialFollowingCount={profile.followingCount ?? 0}
                isOwnProfile={true}
                showFollowButton={false}
                className="mt-3 justify-center rounded-xl border border-border/70 bg-muted/40 px-3.5 py-2 sm:justify-start sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0"
              />
            </div>
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:shrink-0 sm:items-end">
            <div className="flex w-full flex-col gap-2 lg:w-auto lg:flex-row-reverse">
              <Link
                href={`/profiles/${encodeURIComponent(profile.username)}`}
                className={tactileButtonClasses("blue", "default", "w-full justify-center lg:w-auto")}
              >
                {tApp("viewPublicProfile")}
              </Link>

              <Link
                href="/wallet"
                className={tactileButtonClasses("slate", "default", "w-full lg:w-auto")}
              >
                <Coins aria-hidden="true" className="h-4 w-4 shrink-0" />
                {t("manageWallet")}
              </Link>
            </div>

            {onOpenAccountSecurity ? (
              <button
                type="button"
                onClick={onOpenAccountSecurity}
                data-testid="profile-me-security-trigger"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-border/70 bg-muted/40 px-3.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-foreground sm:w-auto sm:border-0 sm:bg-transparent sm:px-0 sm:py-1 sm:text-primary sm:hover:bg-transparent sm:hover:underline"
              >
                <UserCog className="h-3.5 w-3.5 shrink-0" />
                <span>{t("manageAccountSecurity")}</span>
              </button>
            ) : null}
          </div>
        </div>

        <div className="relative z-10 mt-5 rounded-xl border border-border/70 bg-muted/35 p-4 text-left sm:mt-6 sm:rounded-none sm:border-0 sm:border-t sm:border-border sm:bg-transparent sm:p-0 sm:pt-5">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {tPub("bio")}
          </h2>
          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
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
      onOpenAccountSecurity={() =>
        clerk.openUserProfile({ __experimental_startPath: "/security" })
      }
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
