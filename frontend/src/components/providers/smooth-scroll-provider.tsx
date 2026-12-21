"use client";

import { createContext, useCallback, useContext, useEffect, useRef, type PropsWithChildren } from "react";
import Lenis from "lenis";
import { usePathname } from "next/navigation";

type ScrollTarget = number | HTMLElement;
const SmoothScrollContext = createContext<(target: ScrollTarget, offset?: number) => void>(() => {});

export function useSmoothScroll() {
  return useContext(SmoothScrollContext);
}

export function SmoothScrollProvider({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const lenisRef = useRef<Lenis | null>(null);
  const scrollTo = useCallback((target: ScrollTarget, offset = 0) => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset, force: true });
    } else {
      const top = typeof target === "number" ? target : target.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: Math.max(0, top + offset), behavior: "instant" });
    }
  }, []);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const lenis = new Lenis({
      autoRaf: false,
      lerp: 0.1,
      smoothWheel: true,
      anchors: true
    });
    lenisRef.current = lenis;

    let rafId = 0;

    const onFrame = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(onFrame);
    };

    rafId = window.requestAnimationFrame(onFrame);

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      lenisRef.current = null;
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || window.location.hash) {
      return;
    }

    const scrollToTop = () => {
      lenisRef.current?.scrollTo(0, { immediate: true, force: true });
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };

    scrollToTop();
    const raf = window.requestAnimationFrame(scrollToTop);
    return () => {
      window.cancelAnimationFrame(raf);
    };
  }, [pathname]);

  return <SmoothScrollContext.Provider value={scrollTo}>{children}</SmoothScrollContext.Provider>;
}
