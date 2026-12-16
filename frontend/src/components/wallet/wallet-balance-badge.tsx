"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { useTranslations } from "next-intl";
import { Coins } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";

export const WALLET_UPDATED_EVENT = "rallies:wallet-updated";

export const dispatchWalletUpdated = (balance: number): void => {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(
    new CustomEvent<{ balance: number }>(WALLET_UPDATED_EVENT, {
      detail: { balance }
    })
  );
};

export const WalletBalanceBadge: React.FC = () => {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const tWallet = useTranslations("wallet");
  const tNav = useTranslations("nav");
  const prefersReducedMotion = useReducedMotion();

  const [balance, setBalance] = useState<number | null>(null);
  const [displayBalance, setDisplayBalance] = useState<number | null>(null);

  const motionValue = useMotionValue(0);
  const springValue = useSpring(motionValue, {
    stiffness: 180,
    damping: 26,
    mass: 0.6
  });
  const hasInitializedRef = useRef(false);

  useEffect(() => {
    if (balance === null) {
      return;
    }

    if (prefersReducedMotion || !hasInitializedRef.current) {
      hasInitializedRef.current = true;
      motionValue.jump(balance);
      setDisplayBalance(balance);
      return;
    }

    motionValue.set(balance);
  }, [balance, motionValue, prefersReducedMotion]);

  useEffect(() => {
    const unsubscribe = springValue.on("change", (latest) => {
      if (hasInitializedRef.current) {
        setDisplayBalance(Math.round(latest));
      }
    });
    return () => unsubscribe();
  }, [springValue]);

  const fetchBalance = useCallback(async () => {
    if (!isLoaded || !isSignedIn) {
      return;
    }

    try {
      const token = await getToken();
      if (!token) {
        return;
      }

      const response = await fetch(`${getApiBaseUrl()}/wallet/balance`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store"
      });

      if (!response.ok) {
        return;
      }

      const data = (await response.json()) as { balance: number };
      setBalance(data.balance);
    } catch {
      // Keep the last known balance if background refresh fails.
    }
  }, [isLoaded, isSignedIn, getToken]);

  useEffect(() => {
    void fetchBalance();
  }, [fetchBalance]);

  useEffect(() => {
    const handleFocus = () => {
      void fetchBalance();
    };

    const handleWalletUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{ balance?: number }>;
      if (typeof customEvent.detail?.balance === "number") {
        setBalance(customEvent.detail.balance);
      } else {
        void fetchBalance();
      }
    };

    window.addEventListener("focus", handleFocus);
    window.addEventListener(WALLET_UPDATED_EVENT, handleWalletUpdated);

    return () => {
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener(WALLET_UPDATED_EVENT, handleWalletUpdated);
    };
  }, [fetchBalance]);

  if (!isLoaded || !isSignedIn) {
    return null;
  }

  return (
    <Link
      href="/wallet"
      aria-label={`${tNav("wallet")}: ${balance ?? 0} ${tWallet("coinsUnit")}`}
      title={tWallet("balanceLabel")}
      className={cn(
        buttonVariants({ variant: "outline", size: "sm" }),
        "gap-1.5 rounded-full border-amber-500/50 bg-amber-500/10 px-3 font-semibold text-amber-700 shadow-[0_0_16px_-4px_rgba(255,159,28,0.35)] transition-colors hover:border-amber-400/70 hover:bg-amber-500/20 hover:text-amber-800 dark:text-amber-300 dark:hover:text-amber-200"
      )}
    >
      <Coins className="h-4 w-4 shrink-0 text-amber-500 dark:text-amber-400" />
      <span className="font-display text-base leading-none tabular-nums">
        {displayBalance ?? "—"}
      </span>
      <span className="hidden text-xs font-medium text-amber-700/80 dark:text-amber-200/80 sm:inline">
        {tWallet("coinsUnit")}
      </span>
    </Link>
  );
};
