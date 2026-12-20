import React from "react";
import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import {
  Calendar,
  ExternalLink,
  Trophy,
  ArrowLeft,
  Lock,
  Award,
  BarChart3
} from "lucide-react";
import { getApiBaseUrl } from "@/lib/api/config";
import { buildLocaleAlternates, getOgLocale, SITE_NAME } from "@/lib/seo";
import type { ProfileLeagueRankingsResponseView } from "@/components/leagues/league-types";
import { ProfileLeaguesSection } from "@/components/leagues/profile-leagues-section";
import { ProfileClubsSection } from "@/components/profiles/profile-clubs-section";
import { ProfileFollowBar } from "@/components/profiles/profile-follow-bar";
import { ProfileShareButton } from "@/components/profiles/profile-share-modal";
import { PublicProfileCollectibleCard } from "@/components/profiles/public-profile-collectible-card";
import { ProfileTournamentsSection } from "@/components/profiles/profile-tournaments-section";
import { PublicProfileEditPanel } from "@/components/profiles/public-profile-edit-panel";
import {
  formatBestResult,
  type ProfileClubsResponseView,
  type ProfileStandaloneTournamentResultsResponseView,
  type PublicProfileData
} from "@/components/profiles/profile-types";
import { MascotLottie } from "@/components/shared/mascot-lottie";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type ProfilePageProps = {
  params: Promise<{
    locale: string;
    username: string;
  }>;
};

type FetchPublicProfileResult =
  | { kind: "ok"; profile: PublicProfileData }
  | { kind: "club_mates_only" }
  | { kind: "not_found" };

async function getOptionalAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    try {
      const { getToken } = await auth();
      const token = await getToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Anonymous visitor
    }
  }
  return headers;
}

async function fetchPublicProfile(slug: string): Promise<FetchPublicProfileResult> {
  try {
    const headers = await getOptionalAuthHeaders();

    const res = await fetch(
      `${getApiBaseUrl()}/profiles/${encodeURIComponent(slug)}`,
      { headers, cache: "no-store" }
    );
    if (res.status === 403) {
      return { kind: "club_mates_only" };
    }
    if (!res.ok) {
      return { kind: "not_found" };
    }
    return { kind: "ok", profile: (await res.json()) as PublicProfileData };
  } catch {
    return { kind: "not_found" };
  }
}

async function fetchProfileLeagueRankings(
  username: string
): Promise<ProfileLeagueRankingsResponseView> {
  try {
    const headers = await getOptionalAuthHeaders();
    const res = await fetch(
      `${getApiBaseUrl()}/leagues/profiles/${encodeURIComponent(username)}/rankings`,
      { headers, cache: "no-store" }
    );
    if (!res.ok) {
      return { username, canManageVisibility: false, items: [] };
    }
    const payload = (await res.json()) as ProfileLeagueRankingsResponseView;
    return {
      username: payload.username ?? username,
      canManageVisibility: Boolean(payload.canManageVisibility),
      items: payload.items ?? []
    };
  } catch {
    return { username, canManageVisibility: false, items: [] };
  }
}

async function fetchProfileClubs(
  username: string
): Promise<ProfileClubsResponseView> {
  try {
    const headers = await getOptionalAuthHeaders();
    const res = await fetch(
      `${getApiBaseUrl()}/clubs/profiles/${encodeURIComponent(username)}`,
      { headers, cache: "no-store" }
    );
    if (!res.ok) {
      return {
        username,
        showClubsOnProfile: true,
        canManageVisibility: false,
        items: []
      };
    }
    const payload = (await res.json()) as ProfileClubsResponseView;
    return {
      username: payload.username ?? username,
      showClubsOnProfile: payload.showClubsOnProfile ?? true,
      canManageVisibility: Boolean(payload.canManageVisibility),
      items: payload.items ?? []
    };
  } catch {
    return {
      username,
      showClubsOnProfile: true,
      canManageVisibility: false,
      items: []
    };
  }
}

async function fetchProfileTournaments(
  username: string
): Promise<ProfileStandaloneTournamentResultsResponseView> {
  try {
    const headers = await getOptionalAuthHeaders();
    const res = await fetch(
      `${getApiBaseUrl()}/tournaments/profiles/${encodeURIComponent(username)}/results`,
      { headers, cache: "no-store" }
    );
    if (!res.ok) {
      return { username, canManageVisibility: false, items: [] };
    }
    const payload =
      (await res.json()) as ProfileStandaloneTournamentResultsResponseView;
    return {
      username: payload.username ?? username,
      canManageVisibility: Boolean(payload.canManageVisibility),
      items: payload.items ?? []
    };
  } catch {
    return { username, canManageVisibility: false, items: [] };
  }
}

async function fetchAuthenticatedUsername(): Promise<string | null> {
  try {
    const headers = await getOptionalAuthHeaders();
    if (!headers.Authorization) {
      return null;
    }
    const res = await fetch(`${getApiBaseUrl()}/profiles/me`, {
      headers,
      cache: "no-store"
    });
    if (!res.ok) {
      return null;
    }
    const payload = (await res.json()) as { username?: string };
    return typeof payload.username === "string" ? payload.username : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params
}: ProfilePageProps): Promise<Metadata> {
  const { username, locale } = await params;
  const result = await fetchPublicProfile(username);
  const t = await getTranslations({ locale, namespace: "profiles.public" });

  if (result.kind !== "ok") {
    return {
      title: `${t("notFoundTitle")} | Rallies`,
      description: t("notFoundDescription")
    };
  }

  const profile = result.profile;
  const displayName = profile.fullName?.trim() || `@${profile.username}`;
  const title = `${displayName} (@${profile.username}) | Rallies`;
  const description =
    profile.description ||
    `${displayName} - table tennis player from ${[profile.city, profile.state, profile.country].filter(Boolean).join(", ")}.`;

  const alternates = buildLocaleAlternates(locale, `/profiles/${encodeURIComponent(profile.username)}`);

  return {
    title,
    description,
    alternates,
    openGraph: {
      title,
      description,
      type: "profile",
      url: alternates.canonical as string,
      siteName: SITE_NAME,
      locale: getOgLocale(locale)
    },
    twitter: {
      card: "summary",
      title,
      description
    }
  };
}

export default async function PublicProfilePage({ params }: ProfilePageProps) {
  const { username, locale } = await params;
  const result = await fetchPublicProfile(username);
  const t = await getTranslations({ locale, namespace: "profiles.public" });
  const tEnums = await getTranslations({ locale, namespace: "profiles.enums" });

  if (result.kind === "club_mates_only") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center sm:px-6">
        <Card className="p-8 sm:p-12" data-testid="profile-club-mates-only-card">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/15 text-amber-500">
            <Lock className="h-8 w-8" />
          </div>
          <h1 className="font-bold text-foreground text-2xl tracking-tight">
            {t("clubMatesOnlyTitle")}
          </h1>
          <p className="mt-2 text-muted-foreground text-sm leading-relaxed">
            {t("clubMatesOnlyDescription")}
          </p>
          <div className="mt-8">
            <Link href={`/${locale}/profiles`}>
              <Button variant="outline" className="gap-2">
                <ArrowLeft className="h-4 w-4" />
                {t("backToDirectory")}
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (result.kind === "not_found") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center sm:px-6">
        <Card className="flex flex-col items-center p-8 sm:p-12">
          <MascotLottie variant="emptyTable" alt={t("notFoundTitle")} className="mb-4 h-24 w-24" />
          <h1 className="font-bold text-foreground text-2xl tracking-tight">
            {t("notFoundTitle")}
          </h1>
          <p className="mt-2 text-muted-foreground text-sm leading-relaxed">
            {t("notFoundDescription")}
          </p>
          <div className="mt-8">
            <Link href={`/${locale}/profiles`}>
              <Button variant="outline" className="gap-2">
                <ArrowLeft className="h-4 w-4" />
                {t("backToDirectory")}
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const profile = result.profile;
  const [leagueRankings, profileClubs, profileTournaments, ownUsername] =
    await Promise.all([
      fetchProfileLeagueRankings(profile.username),
      fetchProfileClubs(profile.username),
      fetchProfileTournaments(profile.username),
      fetchAuthenticatedUsername()
    ]);
  const displayName = profile.fullName?.trim() || `@${profile.username}`;
  const locationStr = [profile.city, profile.state, profile.country]
    .filter(Boolean)
    .join(", ");
  const memberSinceDate = new Date(profile.createdAt).toLocaleDateString(locale, {
    year: "numeric",
    month: "long"
  });

  const isOwnProfile = ownUsername
    ? ownUsername.toLowerCase() === profile.username.toLowerCase()
    : Boolean(profileClubs.canManageVisibility);

  const visibleClubs = profileClubs.showClubsOnProfile
    ? profileClubs.items.filter((club) => club.showOnProfile)
    : [];
  const primaryClub = visibleClubs[0] ?? null;

  const primaryRating = profile.ratings[0] ?? null;
  const ratingSummary = primaryRating
    ? `${
        primaryRating.system === "OTHER" && primaryRating.customSystemName
          ? primaryRating.customSystemName
          : tEnums(`ratingSystem.${primaryRating.system}`)
      }: ${primaryRating.points} PTS`
    : profile.hasNoRating
      ? tEnums("noRatingBadge")
      : t("notSpecified");

  const shareUrl = `https://rallies.app/${locale}/profiles/${encodeURIComponent(profile.username)}`;

  const shareCardData = {
    displayName,
    username: profile.username,
    location: locationStr,
    category: profile.category?.trim() || null,
    gripLabel: profile.gripStyle
      ? tEnums(`gripStyle.${profile.gripStyle}`)
      : t("notSpecified"),
    handLabel: profile.dominantHand
      ? tEnums(`dominantHand.${profile.dominantHand}`)
      : t("notSpecified"),
    playStyleLabel: profile.playStyle
      ? tEnums(`playStyle.${profile.playStyle}`)
      : t("notSpecified"),
    ratingSummary,
    clubName: primaryClub?.clubName ?? null,
    clubLogoUrl: primaryClub?.clubLogoUrl ?? null,
    avatarUrl: profile.avatarUrl,
    profileUrl: shareUrl
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6">
      {/* Navigation & Action Header */}
      <div className="flex items-center justify-between gap-3">
        <Link href={isOwnProfile ? `/${locale}/profiles/me` : `/${locale}/profiles`}>
          <Button
            variant="ghost"
            size="sm"
            className="gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            {isOwnProfile ? t("backToMyProfile") : t("backToDirectory")}
          </Button>
        </Link>
        <ProfileShareButton
          cardData={shareCardData}
          isOwnProfile={isOwnProfile}
          shareUrl={shareUrl}
        />
      </div>

      {/* 3D Collectible Player Card Hero */}
      <PublicProfileCollectibleCard
        profile={profile}
        club={
          primaryClub
            ? {
                name: primaryClub.clubName,
                logoUrl: primaryClub.clubLogoUrl,
                slug: primaryClub.clubSlug
              }
            : null
        }
      />

      {/* Technical Profile, Bio & Extended Info Card */}
      <Card className="p-6 sm:p-8" data-testid="profile-technical-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h2 className="font-heading text-lg font-bold text-foreground sm:text-xl">
              {t("technicalDetailsTitle")}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-4 text-muted-foreground text-xs sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
                {t("memberSince")} {memberSinceDate}
              </span>
            </div>
            <div className="mt-3">
              <ProfileFollowBar
                username={profile.username}
                initialFollowersCount={profile.followersCount ?? 0}
                initialFollowingCount={profile.followingCount ?? 0}
                initialIsFollowing={Boolean(profile.isFollowing)}
                isOwnProfile={isOwnProfile}
                showFollowButton={!isOwnProfile}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success" className="gap-1.5 px-2.5 py-0.5 text-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-success" />
              {t("active")}
            </Badge>
            {profile.visibility === "CLUB_MATES" ? (
              <Badge variant="outline" className="gap-1 text-xs">
                <Lock className="h-3 w-3 text-amber-500" />
                <span>{tEnums("visibility.CLUB_MATES")}</span>
              </Badge>
            ) : null}
          </div>
        </div>

        {/* Bio Section */}
        <div className="mt-5">
          <h3 className="font-semibold text-muted-foreground text-xs uppercase tracking-wider">
            {t("bio")}
          </h3>
          <p className="mt-2 whitespace-pre-wrap text-foreground/90 text-sm leading-relaxed sm:text-base">
            {profile.description?.trim() || t("noBio")}
          </p>
        </div>

        {/* Sport Specs Grid */}
        <div className="mt-6 border-border border-t pt-5">
          <h3 className="mb-3 flex items-center gap-2 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
            <Award className="h-3.5 w-3.5 text-brand-lime [.light_&]:text-brand-lime-ink" />
            <span>{t("sportProfile")}</span>
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-muted p-3">
              <p className="text-muted-foreground text-xs">{t("gripLabel")}</p>
              <p className="mt-1 font-semibold text-foreground text-sm">
                {profile.gripStyle
                  ? tEnums(`gripStyle.${profile.gripStyle}`)
                  : t("notSpecified")}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted p-3">
              <p className="text-muted-foreground text-xs">{t("handLabel")}</p>
              <p className="mt-1 font-semibold text-foreground text-sm">
                {profile.dominantHand
                  ? tEnums(`dominantHand.${profile.dominantHand}`)
                  : t("notSpecified")}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted p-3">
              <p className="text-muted-foreground text-xs">{t("playStyleLabel")}</p>
              <p className="mt-1 font-semibold text-foreground text-sm">
                {profile.playStyle
                  ? tEnums(`playStyle.${profile.playStyle}`)
                  : t("notSpecified")}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-muted p-3">
              <p className="text-muted-foreground text-xs">{t("categoryLabel")}</p>
              <p className="mt-1 font-semibold text-foreground text-sm">
                {profile.category?.trim() || t("notSpecified")}
              </p>
            </div>
          </div>
        </div>

        {/* Ratings Section */}
        <div className="mt-6 border-border border-t pt-5">
          <h3 className="mb-3 flex items-center gap-2 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
            <BarChart3 className="h-3.5 w-3.5 text-brand-lime [.light_&]:text-brand-lime-ink" />
            <span>{t("ratingsTitle")}</span>
          </h3>
          {profile.hasNoRating ? (
            <Badge variant="secondary" className="text-xs">
              {tEnums("noRatingBadge")}
            </Badge>
          ) : profile.ratings.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {profile.ratings.map((rating, idx) => {
                const systemLabel =
                  rating.system === "OTHER" && rating.customSystemName
                    ? rating.customSystemName
                    : tEnums(`ratingSystem.${rating.system}`);
                return (
                  <Badge key={idx} variant="success" className="px-3 py-1 text-xs font-display tabular-nums">
                    {systemLabel}: {rating.points} pts
                  </Badge>
                );
              })}
            </div>
          ) : (
            <p className="text-muted-foreground text-xs">{t("notSpecified")}</p>
          )}
        </div>

        {/* Best Results Section */}
        <div className="mt-6 border-border border-t pt-5">
          <h3 className="mb-3 flex items-center gap-2 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            <span>{t("bestResultsTitle")}</span>
          </h3>
          {profile.bestResults.length > 0 ? (
            <ul className="space-y-2">
              {profile.bestResults.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl border border-border bg-muted px-3.5 py-2.5 text-foreground text-sm"
                >
                  <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  <span>
                    {formatBestResult(
                      item,
                      tEnums(`placement.${item.placement}`)
                    )}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-xs">{t("noBestResults")}</p>
          )}
        </div>

        {/* Social / External Links */}
        {profile.instagramUrl && (
          <div className="mt-6 border-border border-t pt-5">
            <a
              href={profile.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted px-3 py-1.5 font-medium text-foreground text-xs transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <ExternalLink className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
              <span>{t("instagram")}</span>
            </a>
          </div>
        )}

        <PublicProfileEditPanel profile={profile} />
      </Card>

      <ProfileLeaguesSection
        items={leagueRankings.items}
        canManageVisibility={Boolean(leagueRankings.canManageVisibility)}
      />

      {/* Ecosystem Activity Sections */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ProfileClubsSection
          items={profileClubs.items}
          showClubsOnProfile={profileClubs.showClubsOnProfile}
          canManageVisibility={profileClubs.canManageVisibility}
        />

        <ProfileTournamentsSection
          items={profileTournaments.items}
          canManageVisibility={profileTournaments.canManageVisibility}
        />
      </div>
    </div>
  );
}
