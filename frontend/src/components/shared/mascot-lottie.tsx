"use client";

import React, { useState } from "react";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";
import { m, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export type MascotVariant =
  | "heroIdle"
  | "emptyTable"
  | "victory"
  | "coinCelebrate"
  | "offline";

const VARIANT_IMAGES: Record<
  MascotVariant,
  { src: string; fallback: string }
> = {
  heroIdle: { src: "/mascot-4.png", fallback: "/mascot-1.svg" },
  emptyTable: { src: "/mascot-3.png", fallback: "/mascot-5.svg" },
  victory: { src: "/mascot-1.svg", fallback: "/mascot-4.png" },
  coinCelebrate: { src: "/mascot-2.png", fallback: "/mascot-4.png" },
  offline: { src: "/mascot-3.png", fallback: "/mascot-5.svg" }
};

type MascotLottieProps = {
  variant?: MascotVariant;
  /** Optional .lottie animation path under /public/lottie/ */
  src?: string;
  imageSrc?: string;
  fallbackImageSrc?: string;
  alt: string;
  testId?: string;
  className?: string;
  imgClassName?: string;
};

/**
 * Unified Pingo mascot slot supporting dotLottie animations with crisp SVG/PNG fallback
 * and automatic reduced-motion handling.
 */
export function MascotLottie({
  variant = "heroIdle",
  src,
  imageSrc,
  fallbackImageSrc,
  alt,
  testId,
  className,
  imgClassName
}: MascotLottieProps) {
  const prefersReducedMotion = useReducedMotion();
  const [lottieFailed, setLottieFailed] = useState(false);

  const defaults = VARIANT_IMAGES[variant];
  const primaryImg = imageSrc ?? defaults.src;
  const fallbackImg = fallbackImageSrc ?? defaults.fallback;
  const [currentImg, setCurrentImg] = useState(primaryImg);

  const shouldRenderLottie = Boolean(src) && !prefersReducedMotion && !lottieFailed;

  if (shouldRenderLottie && src) {
    return (
      <div
        data-testid={testId}
        aria-label={alt}
        role="img"
        className={cn("flex items-center justify-center", className)}
      >
        <DotLottieReact
          src={src}
          loop
          autoplay
          dotLottieRefCallback={(dotLottie) => {
            dotLottie?.addEventListener("loadError", () => {
              setLottieFailed(true);
            });
          }}
        />
      </div>
    );
  }

  return (
    <m.div
      animate={
        prefersReducedMotion
          ? undefined
          : { y: [0, -5, 0] }
      }
      transition={
        prefersReducedMotion
          ? undefined
          : { duration: 3.8, repeat: Infinity, ease: "easeInOut" }
      }
      className={cn("flex items-center justify-center", className)}
    >
      <img
        src={currentImg}
        alt={alt}
        data-testid={testId}
        className={cn("h-full w-full object-contain drop-shadow-xl", imgClassName)}
        onError={() => {
          if (currentImg !== fallbackImg) {
            setCurrentImg(fallbackImg);
          }
        }}
      />
    </m.div>
  );
}
