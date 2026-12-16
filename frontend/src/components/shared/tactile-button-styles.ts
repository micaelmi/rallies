import { cn } from "@/lib/utils";

export type TactileButtonTone = "blue" | "emerald" | "crimson" | "amber" | "slate";
export type TactileButtonSize = "sm" | "default" | "lg";

const TONE_STYLES: Record<TactileButtonTone, string> = {
  blue: "bg-blue-600 text-white border-blue-800 hover:bg-blue-500 shadow-md shadow-blue-950/30",
  emerald:
    "bg-emerald-600 text-white border-emerald-800 hover:bg-emerald-500 shadow-md shadow-emerald-950/30",
  crimson:
    "bg-rose-600 text-white border-rose-800 hover:bg-rose-500 shadow-md shadow-rose-950/30",
  amber:
    "bg-amber-500 text-slate-950 border-amber-700 hover:bg-amber-400 shadow-md shadow-amber-950/25",
  slate:
    "bg-card text-foreground border border-border border-b-4 border-b-slate-950/80 hover:bg-accent dark:bg-[#152847] dark:border-[#1E3354] dark:border-b-[#08101E] dark:hover:bg-[#1B3359]"
};

const SIZE_STYLES: Record<TactileButtonSize, string> = {
  sm: "h-9 rounded-lg px-3.5 text-xs",
  default: "h-10 rounded-xl px-4 py-2 text-sm",
  lg: "h-11 rounded-xl px-6 text-sm sm:text-base"
};

export function tactileButtonClasses(
  tone: TactileButtonTone = "blue",
  size: TactileButtonSize = "default",
  className?: string
): string {
  return cn(
    "btn-tactile inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
    TONE_STYLES[tone],
    SIZE_STYLES[size],
    className
  );
}
