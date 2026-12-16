import React from "react";
import { cn } from "@/lib/utils";

const JERSEY_PRESETS = [
  {
    bg: "linear-gradient(135deg, #0B3B60 0%, #1D4ED8 55%, #0F1E36 100%)",
    stripe1: "#10B981",
    stripe2: "#FF9F1C"
  },
  {
    bg: "linear-gradient(135deg, #4A1021 0%, #991B1B 52%, #0F1E36 100%)",
    stripe1: "#E63946",
    stripe2: "#FF9F1C"
  },
  {
    bg: "linear-gradient(135deg, #0F2E4D 0%, #2563EB 55%, #070D19 100%)",
    stripe1: "#38BDF8",
    stripe2: "#F59E0B"
  }
] as const;

function hashSlug(slug: string): number {
  let hash = 0;
  for (let i = 0; i < slug.length; i += 1) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return hash;
}

type ClubJerseyPatternProps = {
  slug: string;
  backgroundColorHex?: string | null;
  className?: string;
};

/**
 * Diagonal jersey-stripe and court-line banner for clubs without a custom cover image.
 */
export function ClubJerseyPattern({
  slug,
  backgroundColorHex,
  className
}: ClubJerseyPatternProps) {
  const preset = JERSEY_PRESETS[hashSlug(slug) % JERSEY_PRESETS.length];
  const backgroundStyle = backgroundColorHex
    ? {
        background: `linear-gradient(135deg, ${backgroundColorHex} 0%, #0F1E36 100%)`
      }
    : { background: preset.bg };

  return (
    <div
      aria-hidden="true"
      className={cn("relative h-full w-full overflow-hidden", className)}
      style={backgroundStyle}
    >
      <svg
        viewBox="0 0 360 120"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <polygon points="-20,120 95,0 135,0 20,120" fill={preset.stripe1} opacity="0.34" />
        <polygon points="35,120 150,0 174,0 59,120" fill={preset.stripe2} opacity="0.55" />
        <polygon points="240,120 355,0 385,0 270,120" fill={preset.stripe2} opacity="0.35" />
      </svg>
    </div>
  );
}

type ClubShieldCrestProps = {
  name: string;
  logoUrl?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
};

/**
 * Framed club crest / emblem with crisp white outer ring.
 */
export function ClubShieldCrest({
  name,
  logoUrl,
  size = "md",
  className
}: ClubShieldCrestProps) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "CL";

  const sizeClass =
    size === "sm"
      ? "h-10 w-10 text-xs border-2"
      : size === "lg"
        ? "h-16 w-16 text-lg border-[3px]"
        : "h-14 w-14 text-sm border-[3px]";

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border-white bg-[#0F1E36] font-display font-extrabold tracking-wide text-white shadow-lg",
        sizeClass,
        className
      )}
    >
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={name}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}

type PlayerFallbackAvatarProps = {
  playStyle?: string | null;
  gripStyle?: string | null;
  className?: string;
};

/**
 * Deterministic inline SVG paddle silhouette tinted by player style.
 */
export function PlayerFallbackAvatar({
  playStyle,
  className
}: PlayerFallbackAvatarProps) {
  const normalized = (playStyle ?? "").toUpperCase();
  const palette =
    normalized === "OFFENSIVE"
      ? { bg: "#3D0A11", ring: "#E63946", rubber: "#E63946" }
      : normalized === "DEFENSIVE"
        ? { bg: "#062D24", ring: "#10B981", rubber: "#10B981" }
        : { bg: "#0B3B60", ring: "#2563EB", rubber: "#2563EB" };

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      className={cn("h-full w-full", className)}
    >
      <rect width="64" height="64" rx="16" fill={palette.bg} />
      <circle
        cx="30"
        cy="26"
        r="14"
        fill={palette.rubber}
        stroke="white"
        strokeWidth="2"
      />
      <rect
        x="27"
        y="38"
        width="6"
        height="14"
        rx="2"
        transform="rotate(-22 30 42)"
        fill="#FF9F1C"
      />
      <circle cx="46" cy="20" r="4.5" fill="#FFFFFF" />
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="14"
        fill="none"
        stroke={palette.ring}
        strokeWidth="2"
        opacity="0.55"
      />
    </svg>
  );
}

type IconProps = {
  className?: string;
};

export function PaddleIcon({ className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className={cn("h-4 w-4 shrink-0", className)}
    >
      <circle cx="7" cy="6.5" r="4.5" fill="currentColor" opacity="0.9" />
      <path
        d="M10 9.5L13.2 13.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="12.5" cy="3.5" r="1.5" fill="#FF9F1C" />
    </svg>
  );
}

export function PenholdIcon({ className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className={cn("h-4 w-4 shrink-0", className)}
    >
      <rect x="4" y="2" width="8" height="9" rx="4" fill="currentColor" opacity="0.9" />
      <path
        d="M8 11V14.5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ThreeStarBallIcon({ className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className={cn("h-4 w-4 shrink-0", className)}
    >
      <circle cx="8" cy="8" r="6" fill="currentColor" />
      <circle cx="6.5" cy="6.5" r="1" fill="#070D19" opacity="0.6" />
      <circle cx="9.5" cy="6.5" r="1" fill="#070D19" opacity="0.6" />
      <circle cx="8" cy="9.2" r="1" fill="#070D19" opacity="0.6" />
    </svg>
  );
}

export function NetMeshIcon({ className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className={cn("h-4 w-4 shrink-0", className)}
    >
      <path d="M1.5 11.5H14.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M2.5 5.5V11.5M13.5 5.5V11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="2.5" y="6" width="11" height="3.5" stroke="currentColor" strokeWidth="1" strokeDasharray="2 1.5" />
    </svg>
  );
}
