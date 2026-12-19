import Image from "next/image";
import Link from "next/link";
import { Home, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";

export type NotFoundCopy = {
  badge: string;
  title: string;
  description: string;
  primaryCta: string;
  secondaryCta: string;
  errorLabel: string;
  mascotAlt: string;
};

type NotFoundViewProps = {
  copy: NotFoundCopy;
  homeHref: string;
  appHref: string;
  fullScreen?: boolean;
};

export function NotFoundView({
  copy,
  homeHref,
  appHref,
  fullScreen = false
}: NotFoundViewProps) {
  return (
    <section
      className={cn(
        "relative flex w-full items-center justify-center overflow-hidden px-4 py-10 sm:px-6 sm:py-16",
        fullScreen ? "min-h-screen bg-[#070D19]" : "min-h-[calc(100svh-12rem)]"
      )}
    >
      {/* Ambient arena lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute top-1/2 left-1/2 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-600/12 blur-3xl sm:h-[34rem] sm:w-[34rem]" />
        <div className="absolute -bottom-24 right-1/4 h-64 w-64 rounded-full bg-rose-600/10 blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-[#1E3354] bg-[#0F1E36] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)]">
        {/* Top brand accent strip */}
        <div
          aria-hidden="true"
          className="h-1 w-full bg-gradient-to-r from-blue-600 via-amber-400 to-rose-500"
        />

        {/* Subtle court-line background texture */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 420"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.05]"
        >
          <line x1="300" y1="0" x2="300" y2="420" stroke="white" strokeWidth="1.5" strokeDasharray="6 6" />
          <line x1="0" y1="210" x2="600" y2="210" stroke="white" strokeWidth="1.5" />
          <rect x="28" y="28" width="544" height="364" fill="none" stroke="white" strokeWidth="1.5" rx="8" />
        </svg>

        <div className="relative px-6 pt-8 pb-7 text-center sm:px-10 sm:pt-10 sm:pb-9">
          {/* Status badge */}
          <div className="inline-flex items-center gap-2 rounded-full border border-rose-400/35 bg-rose-500/15 px-3.5 py-1 text-[11px] font-semibold tracking-[0.14em] text-rose-300 uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-400" aria-hidden="true" />
            <span>{copy.badge}</span>
          </div>

          {/* Hero visual: 404 display numeral + mascot-6 spotlight */}
          <div className="relative mx-auto mt-5 flex h-52 items-center justify-center sm:h-60">
            <span
              aria-hidden="true"
              className="font-display pointer-events-none absolute select-none text-[clamp(6.5rem,24vw,10.5rem)] leading-none font-extrabold tracking-tight text-white/[0.06] tabular-nums"
            >
              404
            </span>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute h-44 w-44 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.16)_0%,rgba(59,130,246,0.1)_48%,transparent_72%)] sm:h-52 sm:w-52"
            />

            <Image
              src="/mascot-6.svg"
              alt={copy.mascotAlt}
              width={225}
              height={289}
              priority
              className="relative z-10 h-44 w-auto object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.55)] sm:h-52"
            />
          </div>

          {/* Copy */}
          <h1 className="font-heading mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {copy.title}
          </h1>

          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-300 sm:text-base">
            {copy.description}
          </p>

          {/* Ticket-style perforation divider */}
          <div
            aria-hidden="true"
            className="my-6 border-t border-dashed border-[#1E3354] sm:my-7"
          />

          {/* Tactile arcade actions */}
          <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <Link
              href={homeHref}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border-b-4 border-blue-800 bg-blue-600 px-6 text-sm font-semibold text-white shadow-sm transition-all duration-100 hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 active:translate-y-[3px] active:border-b-0"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>{copy.primaryCta}</span>
            </Link>

            <Link
              href={appHref}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#243B61] border-b-4 border-b-[#0A1526] bg-[#152847] px-6 text-sm font-semibold text-slate-100 transition-all duration-100 hover:bg-[#1C355C] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 active:translate-y-[3px] active:border-b-0"
            >
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              <span>{copy.secondaryCta}</span>
            </Link>
          </div>

          <p className="mt-5 text-xs tracking-wide text-slate-400">
            {copy.errorLabel}:{" "}
            <span className="font-display font-bold text-slate-300 tabular-nums">
              404
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}
