import React from "react";
import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import {
  MapPin,
  Calendar,
  ExternalLink,
  Trophy,
  Users,
  ArrowLeft,
  Share2,
  Lock,
  Award,
  BarChart3
} from "lucide-react";
import { getApiBaseUrl } from "@/lib/api/config";
import type { ProfileLeagueRankingsResponseView } from "@/components/leagues/league-types";
import { ProfileLeaguesSection } from "@/components/leagues/profile-leagues-section";
import { ProfileClubsSection } from "@/components/profiles/profile-clubs-section";
import { ProfileFollowBar } from "@/components/profiles/profile-follow-bar";
import { ProfileTournamentsSection } from "@/components/profiles/profile-tournaments-section";
import { PublicProfileEditPanel } from "@/components/profiles/public-profile-edit-panel";
import {
  formatBestResult,
  type ProfileClubsResponseView,
  type ProfileStandaloneTournamentResultsResponseView,
  type PublicProfileData
} from "@/components/profiles/profile-types";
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

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "profile",
      url: `https://rallies.app/${locale}/profiles/${encodeURIComponent(profile.username)}`,
      siteName: "Rallies"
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
      <div className="mx-auto max-w-2xl py-12 text-center">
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
      <div className="mx-auto max-w-2xl py-12 text-center">
        <Card className="p-8 sm:p-12">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-muted/20 text-muted-foreground">
            <Users className="h-8 w-8" />
          </div>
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
  const [leagueRankings, profileClubs, profileTournaments] = await Promise.all([
    fetchProfileLeagueRankings(profile.username),
    fetchProfileClubs(profile.username),
    fetchProfileTournaments(profile.username)
  ]);
  const displayName = profile.fullName?.trim() || `@${profile.username}`;
  const locationStr = [profile.city, profile.state, profile.country]
    .filter(Boolean)
    .join(", ");
  const memberSinceDate = new Date(profile.createdAt).toLocaleDateString(locale, {
    year: "numeric",
    month: "long"
  });

  return (
    <div className="mx-auto max-w-4xl py-8">
      {/* Navigation & Action Header */}
      <div className="mb-6 flex items-center justify-between">
        <Link href={`/${locale}/profiles`}>
          <Button
            variant="ghost"
            size="sm"
            className="gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("backToDirectory")}
          </Button>
        </Link>
        <Button variant="outline" size="sm" className="gap-2">
          <Share2 className="h-4 w-4" />
          {t("shareProfile")}
        </Button>
      </div>

      {/* Main Profile Hero Card */}
      <Card className="overflow-hidden p-6 sm:p-10">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row">
          <div className="flex items-center gap-5">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-primary font-bold text-primary-foreground text-3xl shadow-sm sm:h-24 sm:w-24">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={displayName}
                  className="h-full w-full object-cover"
                />
              ) : (
                displayName.charAt(0).toUpperCase()
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-bold text-foreground text-2xl tracking-tight sm:text-3xl">
                  {displayName}
                </h1>
                <Badge variant="success" className="gap-1.5 px-2.5 py-0.5 text-xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-success" />
                  {t("active")}
                </Badge>
                {profile.visibility === "CLUB_MATES" && (
                  <Badge variant="outline" className="gap-1 text-xs">
                    <Lock className="h-3 w-3 text-amber-500" />
                    <span>{tEnums("visibility.CLUB_MATES")}</span>
                  </Badge>
                )}
              </div>
              <p className="mt-1 font-medium text-primary text-sm">
                @{profile.username}
              </p>
              <ProfileFollowBar
                username={profile.username}
                initialFollowersCount={profile.followersCount ?? 0}
                initialFollowingCount={profile.followingCount ?? 0}
                initialIsFollowing={Boolean(profile.isFollowing)}
                showFollowButton={true}
              />
              <div className="mt-2.5 flex flex-wrap items-center gap-4 text-muted-foreground text-xs sm:text-sm">
                {locationStr && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 shrink-0 text-primary" />
                    {locationStr}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 shrink-0 text-primary" />
                  {t("memberSince")} {memberSinceDate}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Sport Specs Grid */}
        <div className="mt-6 border-border/60 border-t pt-5">
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
            <Award className="h-3.5 w-3.5 text-primary" />
            <span>{t("sportProfile")}</span>
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
              <p className="text-muted-foreground text-xs">{t("gripLabel")}</p>
              <p className="mt-1 font-semibold text-foreground text-sm">
                {profile.gripStyle
                  ? tEnums(`gripStyle.${profile.gripStyle}`)
                  : t("notSpecified")}
              </p>
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
              <p className="text-muted-foreground text-xs">{t("handLabel")}</p>
              <p className="mt-1 font-semibold text-foreground text-sm">
                {profile.dominantHand
                  ? tEnums(`dominantHand.${profile.dominantHand}`)
                  : t("notSpecified")}
              </p>
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
              <p className="text-muted-foreground text-xs">{t("playStyleLabel")}</p>
              <p className="mt-1 font-semibold text-foreground text-sm">
                {profile.playStyle
                  ? tEnums(`playStyle.${profile.playStyle}`)
                  : t("notSpecified")}
              </p>
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
              <p className="text-muted-foreground text-xs">{t("categoryLabel")}</p>
              <p className="mt-1 font-semibold text-foreground text-sm">
                {profile.category?.trim() || t("notSpecified")}
              </p>
            </div>
          </div>
        </div>

        {/* Ratings Section */}
        <div className="mt-6 border-border/60 border-t pt-5">
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
            <BarChart3 className="h-3.5 w-3.5 text-primary" />
            <span>{t("ratingsTitle")}</span>
          </h2>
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
                  <Badge key={idx} variant="success" className="px-3 py-1 text-xs">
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
        <div className="mt-6 border-border/60 border-t pt-5">
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-muted-foreground text-xs uppercase tracking-wider">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            <span>{t("bestResultsTitle")}</span>
          </h2>
          {profile.bestResults.length > 0 ? (
            <ul className="space-y-2">
              {profile.bestResults.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl border border-border/60 bg-muted/15 px-3.5 py-2.5 text-foreground text-sm"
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
          <div className="mt-6 border-border/60 border-t pt-5">
            <a
              href={profile.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-border/80 bg-card px-3 py-1.5 font-medium text-foreground text-xs transition-colors hover:bg-accent/50 hover:text-accent-foreground"
            >
              <ExternalLink className="h-4 w-4 text-primary" />
              <span>{t("instagram")}</span>
            </a>
          </div>
        )}

        {/* Bio Section */}
        <div className="mt-6 border-border/60 border-t pt-5">
          <h2 className="font-semibold text-muted-foreground text-xs uppercase tracking-wider">
            {t("bio")}
          </h2>
          <p className="mt-2 whitespace-pre-wrap text-foreground/90 text-sm leading-relaxed sm:text-base">
            {profile.description?.trim() || t("noBio")}
          </p>
        </div>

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
