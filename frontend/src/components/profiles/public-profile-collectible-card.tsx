"use client";

import { useCallback, useRef, useState } from "react";
import {
  m,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform
} from "framer-motion";
import { Award, Lock, MapPin, Shield, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  PaddleIcon,
  PenholdIcon,
  PlayerFallbackAvatar
} from "@/components/shared/sport-svgs";
import { Badge } from "@/components/ui/badge";
import { ProfileCard3DCanvas } from "./profile-card-3d-canvas";
import { type PublicProfileData } from "./profile-types";

export type PublicProfileClubBadge = {
  name: string;
  logoUrl: string | null;
  slug?: string;
};

type PublicProfileCollectibleCardProps = {
  profile: PublicProfileData;
  club?: PublicProfileClubBadge | null;
};

function ClubCrest({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "CL";

  return (
    <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full border border-amber-300/60 bg-[#071122] font-display text-[10px] font-extrabold text-amber-200">
      {logoUrl ? (
        <img src={logoUrl} alt={name} className="h-full w-full object-cover" />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}

export function PublicProfileCollectibleCard({
  profile,
  club = null
}: PublicProfileCollectibleCardProps) {
  const t = useTranslations("profiles.public");
  const tEnums = useTranslations("profiles.enums");
  const prefersReducedMotion = useReducedMotion();
  const cardRef = useRef<HTMLDivElement | null>(null);

  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);
  const [tiltState, setTiltState] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const springConfig = { stiffness: 260, damping: 24, mass: 0.6 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);

  const rotateY = useTransform(smoothX, [0, 1], [-9, 9]);
  const rotateX = useTransform(smoothY, [0, 1], [9, -9]);
  const sheenPercentX = useTransform(smoothX, [0, 1], ["0%", "100%"]);
  const sheenPercentY = useTransform(smoothY, [0, 1], ["0%", "100%"]);

  const holographicSheen = useMotionTemplate`radial-gradient(circle 340px at ${sheenPercentX} ${sheenPercentY}, rgba(253, 230, 138, 0.24), rgba(56, 189, 248, 0.14) 38%, rgba(255, 255, 255, 0.04) 65%, transparent 80%)`;

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (prefersReducedMotion || !cardRef.current) {
        return;
      }
      const rect = cardRef.current.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      const ny = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
      mouseX.set(nx);
      mouseY.set(ny);
      setTiltState({
        x: (ny - 0.5) * -14,
        y: (nx - 0.5) * 14
      });
    },
    [mouseX, mouseY, prefersReducedMotion]
  );

  const handlePointerLeave = useCallback(() => {
    setIsHovered(false);
    mouseX.set(0.5);
    mouseY.set(0.5);
    setTiltState({ x: 0, y: 0 });
  }, [mouseX, mouseY]);

  const displayName = profile.fullName?.trim() || `@${profile.username}`;
  const locationStr = [profile.city, profile.state, profile.country]
    .filter(Boolean)
    .join(", ");
  const isPenhold = Boolean(
    profile.gripStyle && profile.gripStyle.toUpperCase().includes("PENHOLD")
  );
  const primaryRating = profile.ratings[0] ?? null;
  const primaryRatingLabel = primaryRating
    ? `${
        primaryRating.system === "OTHER" && primaryRating.customSystemName
          ? primaryRating.customSystemName
          : tEnums(`ratingSystem.${primaryRating.system}`)
      }: ${primaryRating.points} PTS`
    : profile.hasNoRating
      ? tEnums("noRatingBadge")
      : t("notSpecified");

  return (
    <div className="relative mx-auto flex w-full max-w-3xl flex-col items-center justify-center py-3">
      {/* Three.js floating 3D table tennis ball + gold orbital ring beside the card */}
      <div className="pointer-events-none hidden md:block md:absolute md:-right-12 md:top-16 md:z-20 md:h-48 md:w-48">
        <ProfileCard3DCanvas
          tiltX={tiltState.x}
          tiltY={tiltState.y}
          className="h-full w-full"
        />
      </div>

      {/* Perspective wrapper */}
      <div
        style={{ perspective: 1200 }}
        className="relative w-full max-w-[470px] pt-4"
        data-testid="player-card-export"
      >
        <m.div
          ref={cardRef}
          onPointerEnter={() => setIsHovered(true)}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
          data-testid="public-player-collectible-card"
          className="relative rounded-[28px] bg-gradient-to-br from-[#FFF3B0] via-[#C79632] to-[#805014] p-[5px] shadow-[0_24px_60px_-15px_rgba(245,158,11,0.38),inset_0_0_0_1px_#fff0aa] transition-shadow"
        >
          {/* Top-center Golden Crest Notch */}
          <div className="pointer-events-none absolute -top-4 left-1/2 z-30 flex h-14 w-14 -translate-x-1/2 items-center justify-center text-amber-300 drop-shadow-lg">
            <svg aria-hidden="true" viewBox="0 0 56 60" className="absolute inset-0 h-full w-full"><path d="M28 3C21 8 12 10 5 11v20c0 12 9 21 23 26 14-5 23-14 23-26V11C44 10 35 8 28 3Z" fill="#0b172b" stroke="#e9bd61" strokeWidth="4"/><path d="M28 9c-6 4-12 5-17 6v16c0 9 6 16 17 20 11-4 17-11 17-20V15c-5-1-11-2-17-6Z" fill="none" stroke="#8e6729" strokeWidth="1.5"/></svg>
            <PaddleIcon className="relative h-6 w-6 text-amber-300" />
          </div>

          {/* Solid deep navy collectible body */}
          <div className="relative overflow-hidden rounded-[23px] border border-[#6d5127] bg-[#0A172D] p-5 text-white shadow-[inset_0_0_0_2px_#071122] sm:p-6">
            {/* Inner Gold Hairline Frame */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2 rounded-[17px] border-2 border-[#31517a]/80"
            />

            {/* Subtle background radial spotlight */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_26%,rgba(56,189,248,0.16),rgba(245,158,11,0.06)_45%,transparent_72%)]"
            />

            {/* Dynamic Glassmorphic Holographic Sheen overlay */}
              <m.div
                aria-hidden="true"
                style={{ background: holographicSheen }}
                className={
                  isHovered
                    ? "pointer-events-none absolute inset-0 z-20 opacity-100 transition-opacity duration-200 motion-reduce:hidden"
                    : "pointer-events-none absolute inset-0 z-20 opacity-35 transition-opacity duration-300 motion-reduce:hidden"
                }
              />

            {/* Top Header Row: Brand Box + Gold Category Shield */}
            <div className="relative z-10 flex items-start justify-between gap-2 pt-1">
              <div className="rounded-lg border border-white/15 bg-[#060E1E] px-3 py-1.5 shadow-sm">
                <img src="/logo.svg" alt="Rallies" className="h-5 w-[66px] object-contain object-left" />
                <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-sky-300">
                  {t("playerCardEyebrow")}
                </p>
              </div>

              {profile.category ? (
                <div className="relative flex min-h-[67px] min-w-[78px] flex-col items-center justify-center px-2 pb-2 pt-1 text-amber-100 drop-shadow-[0_0_8px_rgba(245,158,11,0.35)]">
                  <svg aria-hidden="true" viewBox="0 0 100 86" preserveAspectRatio="none" className="absolute inset-0 h-full w-full"><path d="M50 3 93 14v38C93 65 78 76 50 83 22 76 7 65 7 52V14Z" fill="#ac7c32" stroke="#ffe29a" strokeWidth="4"/><path d="M50 10 85 19v32c0 10-12 19-35 26-23-7-35-16-35-26V19Z" fill="#2b261d" stroke="#d6af61" strokeWidth="2"/></svg>
                  <Award className="relative h-4 w-4 text-amber-300" />
                  <div className="relative mt-0.5 max-w-[112px] rounded-sm border border-amber-200/70 bg-gradient-to-b from-[#f7d784] to-[#ae7b2f] px-1.5 py-0.5 text-slate-950">
                    <span className="block truncate font-display text-xs font-extrabold uppercase tracking-wider">
                      {profile.category}
                    </span>
                  </div>
                  <div className="relative mt-0.5 flex items-center gap-0.5 text-[9px] text-amber-300">
                    <Star className="h-2.5 w-2.5 fill-current" />
                    <Star className="h-2.5 w-2.5 fill-current" />
                    <Star className="h-2.5 w-2.5 fill-current" />
                  </div>
                </div>
              ) : (
                <Badge variant="success" className="gap-1.5 px-2.5 py-0.5 text-xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  {t("active")}
                </Badge>
              )}
            </div>

            {/* Central Avatar inside Double Gold + Glassmorphic Ring */}
            <div className="relative z-10 mt-4 flex justify-center">
              <div className="rounded-full border border-sky-400/45 bg-sky-500/10 p-2 shadow-[0_0_40px_-6px_rgba(251,191,36,0.45)]">
                <div className="flex h-48 w-48 items-center justify-center overflow-hidden rounded-full border-[3px] border-amber-300 bg-[#071122] shadow-inner sm:h-56 sm:w-56">
                  {profile.avatarUrl ? (
                    <img
                      src={profile.avatarUrl}
                      alt={displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <PlayerFallbackAvatar
                      playStyle={profile.playStyle}
                      gripStyle={profile.gripStyle}
                      seed={profile.username}
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Identity: Name, @handle, Location */}
            <div className="relative z-10 mt-4 text-center">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <h1 className="font-heading text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  {displayName}
                </h1>
                {profile.visibility === "CLUB_MATES" ? (
                  <Lock className="h-4 w-4 text-amber-400" />
                ) : null}
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5 text-xs sm:text-sm">
                <span className="font-semibold text-sky-400">
                  @{profile.username}
                </span>
                {locationStr ? (
                  <span className="inline-flex items-center gap-1 text-slate-300">
                    <MapPin className="h-3.5 w-3.5 text-amber-400" />
                    {locationStr}
                  </span>
                ) : null}
              </div>

              {club ? (
                <div className="mt-3 flex justify-center">
                  {club.slug ? (
                    <Link
                      href={`/clubs/${encodeURIComponent(club.slug)}`}
                      data-testid="profile-card-club"
                      className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/15 bg-[#122647] py-1 pl-1.5 pr-3.5 text-xs font-bold text-slate-100 transition-colors hover:border-amber-300/60 hover:bg-[#17325C] sm:text-sm"
                    >
                      <ClubCrest name={club.name} logoUrl={club.logoUrl} />
                      <span className="truncate">{club.name}</span>
                    </Link>
                  ) : (
                    <div
                      data-testid="profile-card-club"
                      className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/15 bg-[#122647] py-1 pl-1.5 pr-3.5 text-xs font-bold text-slate-100 sm:text-sm"
                    >
                      <ClubCrest name={club.name} logoUrl={club.logoUrl} />
                      <span className="truncate">{club.name}</span>
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            {/* 2x2 Sport Identity Badges */}
            <div className="relative z-10 mt-4 grid grid-cols-2 gap-2">
              <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#122647] px-2.5 py-2 text-xs">
                {isPenhold ? (
                  <PenholdIcon className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                ) : (
                  <PaddleIcon className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                )}
                <span className="truncate font-medium text-slate-100">
                  {profile.gripStyle
                    ? tEnums(`gripStyle.${profile.gripStyle}`)
                    : t("notSpecified")}
                </span>
              </div>

              <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#122647] px-2.5 py-2 text-xs">
                <Award className="h-3.5 w-3.5 shrink-0 text-brand-lime [.light_&]:text-brand-lime-ink" />
                <span className="truncate font-medium text-slate-100">
                  {profile.dominantHand
                    ? tEnums(`dominantHand.${profile.dominantHand}`)
                    : t("notSpecified")}
                </span>
              </div>

              <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#122647] px-2.5 py-2 text-xs">
                <Shield className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="truncate font-medium text-slate-100">
                  {profile.playStyle
                    ? tEnums(`playStyle.${profile.playStyle}`)
                    : t("notSpecified")}
                </span>
              </div>

              <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#122647] px-2.5 py-2 text-xs">
                <Star className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span className="truncate font-medium text-slate-100">
                  {profile.category?.trim() || t("notSpecified")}
                </span>
              </div>
            </div>

            {/* Golden Rating Score Strip */}
            <div className="relative z-10 mt-3.5 rounded-xl border border-amber-400/70 bg-[#060E1E] px-4 py-2.5 text-center shadow-inner">
              <p className="font-display text-lg font-extrabold tracking-wide text-amber-300 tabular-nums sm:text-xl">
                {t("ratingSummaryLabel")}:{" "}
                <span className="text-white">{primaryRatingLabel}</span>
              </p>
            </div>
          </div>
        </m.div>
      </div>
    </div>
  );
}
