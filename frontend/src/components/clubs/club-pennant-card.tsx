"use client";

import { ArrowRight, Crown, MapPin, Megaphone, Sparkles, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { ClubSummaryView, MyClubMembershipSummaryView } from "@/components/clubs/club-types";
import {
  ClubShieldCrest,
  PaddleIcon
} from "@/components/shared/sport-svgs";
import { tactileButtonClasses } from "@/components/shared/tactile-button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { ClubCoverBanner } from "./club-cover-banner";

export type ClubPennantItem = Pick<
  ClubSummaryView,
  "id" | "name" | "slug" | "city" | "state"
> & {
  country?: string | null;
} &
  Partial<
    Pick<
      ClubSummaryView,
      | "description"
      | "logoUrl"
      | "backgroundImageUrl"
      | "backgroundColorHex"
      | "maxMembers"
      | "tier"
      | "memberCount"
    >
  > & {
    myRole?: MyClubMembershipSummaryView["myRole"];
  };

type ClubPennantCardProps = {
  club: ClubPennantItem;
  primaryCtaLabel: string;
  showAnnouncementsShortcut?: boolean;
  testId?: string;
  className?: string;
  hrefOverride?: string;
  isExample?: boolean;
};

export function ClubPennantCard({
  club,
  primaryCtaLabel,
  showAnnouncementsShortcut = false,
  testId,
  className,
  hrefOverride,
  isExample = false
}: ClubPennantCardProps) {
  const tClubs = useTranslations("clubs");
  const tLanding = useTranslations("landing");

  const memberCount = club.memberCount ?? 0;
  const maxMembers = club.maxMembers ?? null;
  const fillPct =
    maxMembers && maxMembers > 0
      ? Math.min(100, Math.round((memberCount / maxMembers) * 100))
      : null;
  const locationText = [club.city, club.state, club.country]
    .filter(Boolean)
    .join(", ");

  const roleLabel =
    club.myRole === "OWNER"
      ? tClubs("status.owner")
      : club.myRole === "ADMIN"
        ? tClubs("status.admin")
        : club.myRole === "MEMBER"
          ? tClubs("status.member")
          : null;

  return (
    <Card
      data-testid={testId}
      className={cn(
        "group relative flex h-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border bg-card shadow-md transition-all hover:-translate-y-0.5 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background",
        club.tier === "SUPER"
          ? "border-amber-400/55 hover:border-amber-400"
          : "border-border hover:border-primary/50",
        className
      )}
    >
      <div>
        {/* Jersey Stripe / Custom Cover Banner */}
        <div className="relative h-28 w-full overflow-hidden">
          <ClubCoverBanner
            name={club.name}
            slug={club.slug}
            backgroundImageUrl={club.backgroundImageUrl}
            backgroundColorHex={club.backgroundColorHex}
            className="h-full"
            zoomOnGroupHover
          />

          {isExample ? (
            <div className="absolute left-3 top-3">
              <Badge className="border-sky-400/50 bg-slate-950/85 text-[11px] font-semibold text-sky-300 backdrop-blur-sm">
                {tLanding("exampleBadge")}
              </Badge>
            </div>
          ) : null}

          <div className="absolute right-3 top-3 flex items-center gap-1.5">
            {club.tier === "SUPER" ? (
              <Badge className="gap-1 border-amber-300/60 bg-gradient-to-r from-amber-400 to-amber-500 text-[11px] font-bold text-slate-950 shadow-sm">
                <Sparkles className="h-3 w-3" />
                {tClubs("tierBadgeSUPER")}
              </Badge>
            ) : null}
            {club.myRole && roleLabel ? (
              club.myRole === "OWNER" ? (
                <Badge className="gap-1 border-amber-300/60 bg-gradient-to-r from-amber-400 to-amber-500 text-[11px] font-bold text-slate-950 shadow-sm">
                  <Crown className="h-3 w-3" />
                  {roleLabel}
                </Badge>
              ) : (
                <Badge className="bg-blue-600 text-[11px] font-semibold text-white shadow-sm">
                  {roleLabel}
                </Badge>
              )
            ) : null}
          </div>
        </div>

        {/* Overlapping Shield Crest */}
        <div className="relative z-10 -mt-7 flex justify-center">
          <ClubShieldCrest name={club.name} logoUrl={club.logoUrl} size="md" />
        </div>

        <div className="space-y-3 px-4 pb-4 pt-2.5 text-center">
          <div>
            <h3 className="line-clamp-1 text-base font-bold text-foreground">
              {club.name}
            </h3>
            <p className="mt-1 inline-flex max-w-full items-center justify-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
              <span className="truncate">{locationText || "—"}</span>
            </p>
          </div>

          {/* Member Capacity Progress Bar */}
          <div className="space-y-1.5 text-left">
            <div className="flex items-center justify-center gap-1.5">
              <Badge
                variant="outline"
                className="gap-1 border-border bg-muted text-[11px] font-semibold tabular-nums"
              >
                <Users className="h-3 w-3 text-brand-lime [.light_&]:text-brand-lime-ink" />
                {maxMembers
                  ? tClubs("membersCapacity", {
                      count: memberCount,
                      max: maxMembers
                    })
                  : tLanding("clubsPreview.members", {
                      count: memberCount
                    })}
              </Badge>
            </div>

            {fillPct !== null ? (
              <div className="relative h-2.5 w-full rounded-full border border-border bg-background p-0.5">
                <div
                  className="relative h-full rounded-full bg-gradient-to-r from-emerald-400 to-blue-500 transition-all"
                  style={{ width: `${Math.max(10, fillPct)}%` }}
                >
                  <span
                    aria-hidden="true"
                    className="absolute -right-2 -top-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-card text-sky-400 shadow"
                  >
                    <PaddleIcon className="h-3 w-3" />
                  </span>
                </div>
              </div>
            ) : null}
          </div>

          {club.description ? (
            <p className="line-clamp-2 text-xs text-muted-foreground">
              {club.description}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-2 px-4 pb-4">
        <Link
          href={hrefOverride ?? `/clubs/${encodeURIComponent(club.slug)}`}
          className="block flex-1 focus-visible:outline-none after:content-[''] after:absolute after:inset-0 after:z-20 after:rounded-2xl"
        >
          <span
            className={tactileButtonClasses(
              "blue",
              "sm",
              "w-full group-hover:bg-blue-500"
            )}
          >
            <span>{primaryCtaLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </Link>
        {showAnnouncementsShortcut ? (
          <Link
            href={`/clubs/${encodeURIComponent(club.slug)}?tab=announcements`}
            className={tactileButtonClasses("slate", "sm", "relative z-30 gap-1.5")}
          >
            <Megaphone className="h-3.5 w-3.5" />
            <span>{tClubs("announcementsShortcutCta")}</span>
          </Link>
        ) : null}
      </div>
    </Card>
  );
}
