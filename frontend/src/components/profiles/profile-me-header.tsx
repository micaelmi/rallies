"use client";

import { useEffect, useRef, useState } from "react";
import { useClerk, useUser } from "@clerk/nextjs";
import {
  Camera,
  CheckCircle2,
  Coins,
  Eye,
  Lock,
  Sparkles,
  UserCog
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useOptionalAuthToken } from "@/components/shared/client-auth-token";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
import { ProfileFollowBar } from "./profile-follow-bar";
import {
  getMissingCompletionFields,
  type OwnProfileData
} from "./profile-types";

const isClerkConfigured = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

type ProfileMeHeaderProps = {
  profile: OwnProfileData;
  initialClerkName?: string | null;
  initialClerkAvatarUrl?: string | null;
  coinsAwardedJustNow?: number;
};

type HeaderInnerProps = ProfileMeHeaderProps & {
  clerkFullName: string | null;
  clerkAvatarUrl: string | null;
  clerkFirstName: string | null;
  clerkLastName: string | null;
  onOpenManageAccount?: () => void;
};

function ProfileMeHeaderInner({
  profile,
  initialClerkName,
  initialClerkAvatarUrl,
  coinsAwardedJustNow = 0,
  clerkFullName,
  clerkAvatarUrl,
  clerkFirstName,
  clerkLastName,
  onOpenManageAccount
}: HeaderInnerProps) {
  const t = useTranslations("profiles.me");
  const tPub = useTranslations("profiles.public");
  const tEnums = useTranslations("profiles.enums");
  const tEdit = useTranslations("profiles.edit");
  const tApp = useTranslations("appHome");
  const getToken = useOptionalAuthToken();

  const [syncedName, setSyncedName] = useState<string | null>(
    clerkFullName ?? initialClerkName ?? profile.fullName
  );
  const [syncedAvatar, setSyncedAvatar] = useState<string | null>(
    clerkAvatarUrl ?? initialClerkAvatarUrl ?? profile.avatarUrl
  );
  const lastSyncFingerprintRef = useRef<string>("");

  useEffect(() => {
    const nextName = clerkFullName ?? initialClerkName ?? profile.fullName ?? null;
    const nextAvatar = clerkAvatarUrl ?? initialClerkAvatarUrl ?? profile.avatarUrl ?? null;

    setSyncedName(nextName);
    setSyncedAvatar(nextAvatar);

    if (!isClerkConfigured) {
      return;
    }

    if (!nextName && !nextAvatar) {
      return;
    }

    const fingerprint = `${nextName ?? ""}::${nextAvatar ?? ""}`;
    if (
      fingerprint === `${profile.fullName ?? ""}::${profile.avatarUrl ?? ""}` ||
      fingerprint === lastSyncFingerprintRef.current
    ) {
      return;
    }

    lastSyncFingerprintRef.current = fingerprint;
    let active = true;

    async function syncClerkIdentity() {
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
            firstName: clerkFirstName ?? null,
            lastName: clerkLastName ?? null,
            fullName: nextName,
            avatarUrl: nextAvatar
          })
        });
      } catch {
        // Non-blocking background sync
      }
    }

    void syncClerkIdentity();
    return () => {
      active = false;
    };
  }, [
    clerkAvatarUrl,
    clerkFirstName,
    clerkFullName,
    clerkLastName,
    getToken,
    initialClerkAvatarUrl,
    initialClerkName,
    profile.avatarUrl,
    profile.fullName
  ]);

  const locationStr = [profile.city, profile.state, profile.country]
    .filter(Boolean)
    .join(", ");

  const displayName = syncedName?.trim() || `@${profile.username}`;
  const initials = (syncedName?.trim() || profile.username).charAt(0).toUpperCase();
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
      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-center gap-5">
            {onOpenManageAccount ? (
              <button
                type="button"
                onClick={onOpenManageAccount}
                title={t("manageAccountHint")}
                aria-label={t("manageAccountHint")}
                data-testid="profile-me-avatar-trigger"
                className="group relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-primary/30 bg-primary/15 shadow-sm transition hover:ring-2 hover:ring-primary sm:h-24 sm:w-24"
              >
                {syncedAvatar ? (
                  <img
                    src={syncedAvatar}
                    alt={displayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="font-bold text-primary text-3xl">{initials}</span>
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                  <Camera className="h-5 w-5 text-white" />
                </span>
              </button>
            ) : (
              <div
                className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-primary/30 bg-primary/15 font-bold text-primary text-3xl shadow-sm sm:h-24 sm:w-24"
                data-testid="profile-me-avatar-static"
              >
                {syncedAvatar ? (
                  <img
                    src={syncedAvatar}
                    alt={displayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials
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
            className={cn(buttonVariants({ variant: "default" }))}
          >
            {tApp("viewPublicProfile")}
          </Link>
        </div>

        <div className="mt-6 border-border/60 border-t pt-5">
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

      {profile.completionRewardGrantedAt ? (
        <Card
          className="flex items-center gap-3 border-emerald-500/30 bg-emerald-500/5 px-4 py-3"
          data-testid="profile-reward-claimed"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
          <div>
            <p className="font-semibold text-foreground text-sm">
              {t("rewardClaimedTitle")}
            </p>
            <p className="text-muted-foreground text-xs">
              {t("rewardClaimedDescription")}
            </p>
          </div>
        </Card>
      ) : (
        <Card
          className="flex flex-col gap-2 border-amber-500/30 bg-amber-500/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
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
      )}
    </div>
  );
}

function ClerkProfileMeHeader(props: ProfileMeHeaderProps) {
  const { user } = useUser();
  const clerk = useClerk();

  return (
    <ProfileMeHeaderInner
      {...props}
      clerkFullName={user?.fullName ?? null}
      clerkAvatarUrl={user?.imageUrl ?? null}
      clerkFirstName={user?.firstName ?? null}
      clerkLastName={user?.lastName ?? null}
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
      clerkFullName={null}
      clerkAvatarUrl={null}
      clerkFirstName={null}
      clerkLastName={null}
    />
  );
}
