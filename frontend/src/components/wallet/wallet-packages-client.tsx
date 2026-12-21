"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  AlertCircle,
  CalendarClock,
  Check,
  Coins,
  CreditCard,
  Crown,
  Infinity as InfinityIcon,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
  Zap
} from "lucide-react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MascotLottie } from "@/components/shared/mascot-lottie";
import {
  PaddleIcon,
  ThreeStarBallIcon
} from "@/components/shared/sport-svgs";
import { TactileButton } from "@/components/shared/tactile-button";
import { Card } from "@/components/ui/card";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
import { StripeEmbeddedCheckout } from "./stripe-embedded-checkout";
import { dispatchWalletUpdated } from "./wallet-balance-badge";
import { WalletHistoryCard } from "./wallet-history-card";
import { WalletPaymentsCard } from "./wallet-payments-card";
import { WalletTransferCard } from "./wallet-transfer-card";
import type {
  BillingPaymentItemView,
  BillingPaymentsResponseView,
  BillingStatusView,
  WalletHistoryResponseView,
  WalletLedgerEntryView,
  WalletTransferResponseView
} from "./wallet-types";

export type BillingPackageView = {
  id: string;
  priceId: string;
  coinsAmount: number;
  kind: "ONE_TIME" | "SUBSCRIPTION";
  displayPriceCents: number;
  currency: "BRL" | "USD";
};

type WalletPackagesClientProps = {
  balance: number;
  packages: BillingPackageView[];
  initialHistory?: WalletLedgerEntryView[];
  initialNextCursor?: string | null;
  initialBillingStatus?: BillingStatusView;
  initialPayments?: BillingPaymentItemView[];
  getToken?: () => Promise<string | null>;
};

const defaultBillingStatus: BillingStatusView = {
  hasCustomer: false,
  hasActiveSubscription: false,
  subscriptionStatus: null,
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  customerEmail: null,
  customerName: null
};

const defaultGetToken = async (): Promise<string | null> => null;

type StatusNotice = {
  tone: "success" | "info" | "error";
  message: string;
};

type SyncCheckoutResponse = {
  status: "credited" | "already_processed" | "pending";
  balance: number;
};

const MAX_SYNC_ATTEMPTS = 4;
const SYNC_RETRY_DELAY_MS = 1500;

type KnownPackId =
  | "starter_pack"
  | "pro_pack"
  | "organizer_pack"
  | "club_pass_monthly";

type PackVisualMeta = {
  discountBadge: string | null;
  isHero: boolean;
  renderIcon: (className?: string) => React.ReactNode;
};

const PACK_VISUAL_META: Record<KnownPackId, PackVisualMeta> = {
  starter_pack: {
    discountBadge: null,
    isHero: false,
    renderIcon: (className) => <ThreeStarBallIcon className={className} />
  },
  pro_pack: {
    discountBadge: "-20%",
    isHero: false,
    renderIcon: (className) => <PaddleIcon className={className} />
  },
  organizer_pack: {
    discountBadge: "-33%",
    isHero: false,
    renderIcon: (className) => <Trophy className={className} />
  },
  club_pass_monthly: {
    discountBadge: "-40%",
    isHero: true,
    renderIcon: (className) => <Crown className={className} />
  }
};

function isKnownPackId(id: string): id is KnownPackId {
  return (
    id === "starter_pack" ||
    id === "pro_pack" ||
    id === "organizer_pack" ||
    id === "club_pass_monthly"
  );
}

function formatMoney(
  cents: number,
  currency: "BRL" | "USD",
  locale: string
): string {
  const intlLocale = locale === "pt-BR" ? "pt-BR" : "en-US";
  return new Intl.NumberFormat(intlLocale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(cents / 100);
}

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

export const WalletPackagesClient: React.FC<WalletPackagesClientProps> = ({
  balance,
  packages,
  initialHistory = [],
  initialNextCursor = null,
  initialBillingStatus = defaultBillingStatus,
  initialPayments = [],
  getToken = defaultGetToken
}) => {
  const t = useTranslations("wallet");
  const locale = useLocale();
  const checkoutLocale: "pt-BR" | "en" = locale === "pt-BR" ? "pt-BR" : "en";
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [currentBalance, setCurrentBalance] = useState(balance);
  const [historyItems, setHistoryItems] =
    useState<WalletLedgerEntryView[]>(initialHistory);
  const [historyNextCursor, setHistoryNextCursor] = useState<string | null>(
    initialNextCursor
  );
  const [billingStatus, setBillingStatus] = useState<BillingStatusView>(
    initialBillingStatus
  );
  const [paymentItems, setPaymentItems] =
    useState<BillingPaymentItemView[]>(initialPayments);
  const [isLoadingMoreHistory, setIsLoadingMoreHistory] = useState(false);
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);
  const [selectedPriceId, setSelectedPriceId] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [statusNotice, setStatusNotice] = useState<StatusNotice | null>(null);

  const getTokenRef = useRef(getToken);
  const tRef = useRef(t);
  const handledSearchSessionRef = useRef<string | null>(null);

  useEffect(() => {
    getTokenRef.current = getToken;
  }, [getToken]);

  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    setCurrentBalance(balance);
  }, [balance]);

  useEffect(() => {
    setHistoryItems(initialHistory);
    setHistoryNextCursor(initialNextCursor);
  }, [initialHistory, initialNextCursor]);

  useEffect(() => {
    setBillingStatus(initialBillingStatus);
  }, [initialBillingStatus]);

  useEffect(() => {
    setPaymentItems((prev) => {
      if (initialPayments.length === 0) {
        return prev.length === 0 ? prev : [];
      }
      const prevById = new Map(prev.map((item) => [item.id, item]));
      return initialPayments.map((item) => {
        const existing = prevById.get(item.id);
        if (
          existing &&
          existing.status === "REFUND_REQUESTED" &&
          item.status === "PAID"
        ) {
          return existing;
        }
        return item;
      });
    });
  }, [initialPayments]);

  useEffect(() => {
    if (!selectedPriceId) {
      return;
    }
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedPriceId(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [selectedPriceId]);

  const refreshBillingStatus = useCallback(async () => {
    try {
      const token = await getTokenRef.current();
      const response = await fetch(`${getApiBaseUrl()}/billing/status`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        cache: "no-store"
      });
      if (!response.ok) {
        return;
      }
      const data = (await response.json()) as BillingStatusView;
      setBillingStatus(data);
    } catch {
      // Non-fatal billing status refresh failure
    }
  }, []);

  const refreshPayments = useCallback(async () => {
    try {
      const token = await getTokenRef.current();
      const response = await fetch(`${getApiBaseUrl()}/billing/payments`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        cache: "no-store"
      });
      if (!response.ok) {
        return;
      }
      const data = (await response.json()) as BillingPaymentsResponseView;
      setPaymentItems(data.items ?? []);
    } catch {
      // Non-fatal payments refresh failure
    }
  }, []);

  const handlePaymentUpdated = useCallback(
    (updated: BillingPaymentItemView) => {
      setPaymentItems((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      router.refresh();
    },
    [router]
  );

  const openCustomerPortal = useCallback(async () => {
    setIsOpeningPortal(true);
    setStatusNotice(null);

    try {
      const token = await getTokenRef.current();
      const response = await fetch(`${getApiBaseUrl()}/billing/portal-session`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ locale: checkoutLocale })
      });

      if (!response.ok) {
        throw new Error(`Portal session failed (${response.status})`);
      }

      const data = (await response.json()) as { url: string };
      window.location.assign(data.url);
    } catch {
      setStatusNotice({
        tone: "error",
        message: tRef.current("portal.error")
      });
      setIsOpeningPortal(false);
    }
  }, [checkoutLocale]);

  const refreshHistory = useCallback(async () => {
    try {
      const token = await getTokenRef.current();
      const response = await fetch(`${getApiBaseUrl()}/wallet/history?limit=15`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        cache: "no-store"
      });
      if (!response.ok) {
        return;
      }
      const data = (await response.json()) as WalletHistoryResponseView;
      setHistoryItems(data.items ?? []);
      setHistoryNextCursor(data.nextCursor ?? null);
    } catch {
      // Non-fatal history refresh failure
    }
  }, []);

  const loadMoreHistory = useCallback(async () => {
    if (!historyNextCursor || isLoadingMoreHistory) {
      return;
    }
    setIsLoadingMoreHistory(true);
    try {
      const token = await getTokenRef.current();
      const response = await fetch(
        `${getApiBaseUrl()}/wallet/history?limit=15&cursor=${encodeURIComponent(historyNextCursor)}`,
        {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          cache: "no-store"
        }
      );
      if (!response.ok) {
        return;
      }
      const data = (await response.json()) as WalletHistoryResponseView;
      setHistoryItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const next = (data.items ?? []).filter((item) => !seen.has(item.id));
        return [...prev, ...next];
      });
      setHistoryNextCursor(data.nextCursor ?? null);
    } finally {
      setIsLoadingMoreHistory(false);
    }
  }, [historyNextCursor, isLoadingMoreHistory]);

  const handleTransferSuccess = useCallback(
    (result: WalletTransferResponseView) => {
      setCurrentBalance(result.wallet.balance);
      dispatchWalletUpdated(result.wallet.balance);
      setHistoryItems((prev) => {
        if (prev.some((item) => item.id === result.entry.id)) {
          return prev;
        }
        return [result.entry, ...prev];
      });
      void refreshHistory();
      router.refresh();
    },
    [refreshHistory, router]
  );

  const syncSessionBalance = useCallback(
    async (sessionId: string) => {
      setIsSyncing(true);
      setStatusNotice(null);

      try {
        const token = await getTokenRef.current();

        let lastResult: SyncCheckoutResponse | null = null;

        for (let attempt = 0; attempt < MAX_SYNC_ATTEMPTS; attempt++) {
          const response = await fetch(
            `${getApiBaseUrl()}/billing/checkout-sessions/${encodeURIComponent(sessionId)}/sync`,
            {
              method: "POST",
              headers: {
                ...(token ? { Authorization: `Bearer ${token}` } : {})
              }
            }
          );

          if (!response.ok) {
            throw new Error(`Sync failed with status ${response.status}`);
          }

          lastResult = (await response.json()) as SyncCheckoutResponse;

          if (lastResult.status !== "pending") {
            break;
          }

          if (attempt < MAX_SYNC_ATTEMPTS - 1) {
            await sleep(SYNC_RETRY_DELAY_MS);
          }
        }

        if (!lastResult) {
          throw new Error("Empty sync response");
        }

        setCurrentBalance(lastResult.balance);
        dispatchWalletUpdated(lastResult.balance);
        setSelectedPriceId(null);
        await Promise.all([
          refreshHistory(),
          refreshBillingStatus(),
          refreshPayments()
        ]);
        router.refresh();

        if (lastResult.status === "pending") {
          setStatusNotice({
            tone: "info",
            message: tRef.current("paymentPending")
          });
        } else {
          setStatusNotice({
            tone: "success",
            message: tRef.current("paymentSuccess")
          });
        }
      } catch (error) {
        console.error("Failed to sync checkout session balance:", error);
        setStatusNotice({
          tone: "error",
          message: tRef.current("syncError")
        });
      } finally {
        setIsSyncing(false);
      }
    },
    [refreshBillingStatus, refreshHistory, refreshPayments, router]
  );

  useEffect(() => {
    const sessionId = searchParams.get("session_id");
    if (!sessionId || handledSearchSessionRef.current === sessionId) {
      return;
    }

    handledSearchSessionRef.current = sessionId;
    void syncSessionBalance(sessionId).finally(() => {
      router.replace(pathname);
    });
  }, [searchParams, syncSessionBalance, router, pathname]);

  const costItems = useMemo(
    () => [
      t("costStrip.broadcast"),
      t("costStrip.publish"),
      t("costStrip.boost"),
      t("costStrip.league")
    ],
    [t]
  );

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "pt-BR" ? "pt-BR" : "en-US", {
        dateStyle: "medium"
      }),
    [locale]
  );

  const selectedPackage = useMemo(
    () => packages.find((pkg) => pkg.priceId === selectedPriceId) ?? null,
    [packages, selectedPriceId]
  );

  const selectedPackageTitle = useMemo(() => {
    if (!selectedPackage) return null;
    if (isKnownPackId(selectedPackage.id)) {
      return t(`packs.${selectedPackage.id}.name`);
    }
    return `${selectedPackage.coinsAmount} ${t("coinsUnit")}`;
  }, [selectedPackage, t]);

  return (
    <div className="space-y-8">
      {/* Header Banner & coin cost strip */}
      <Card className="relative overflow-hidden border-t-2 border-t-amber-500/80 bg-card p-6 sm:p-8">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <p className="font-semibold text-brand-lime [.light_&]:text-brand-lime-ink text-xs uppercase tracking-[0.2em]">
              {t("eyebrow")}
            </p>
            <h1 className="mt-2 font-heading font-bold text-foreground text-3xl tracking-tight">
              {t("title")}
            </h1>
            <p className="mt-2 text-muted-foreground text-sm">
              {t("description")}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2.5">
            <div
              className="flex items-center gap-3.5 rounded-2xl border border-amber-400/50 bg-[#0B172B]/90 px-5 py-3.5 shadow-[0_0_24px_-6px_rgba(255,183,3,0.35)] [.light_&]:border-amber-700/30 [.light_&]:bg-[#f5e9cc] [.light_&]:shadow-none"
              data-testid="wallet-balance-pill"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15">
                <Coins className="h-5 w-5 text-[#FFB703] [.light_&]:text-amber-800" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("balanceLabel")}
                </p>
                <p className="font-display text-3xl font-extrabold leading-none tracking-tight text-[#FFB703] tabular-nums sm:text-4xl [.light_&]:text-amber-900">
                  {currentBalance} {t("coinsUnit")}
                </p>
              </div>
            </div>

            {billingStatus.hasCustomer ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isOpeningPortal}
                onClick={() => void openCustomerPortal()}
                data-testid="wallet-manage-billing-button"
                className="gap-1.5 border-border/80 bg-background/60 text-xs hover:border-primary/50"
              >
                {isOpeningPortal ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CreditCard className="h-3.5 w-3.5 text-brand-lime [.light_&]:text-brand-lime-ink" />
                )}
                <span>
                  {isOpeningPortal
                    ? t("portal.opening")
                    : t("portal.manageBillingButton")}
                </span>
              </Button>
            ) : null}
          </div>
        </div>

        <div
          className="relative z-10 mt-5 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border/60 pt-4 text-xs text-muted-foreground"
          data-testid="wallet-cost-reference-strip"
        >
          {costItems.map((item, idx) => (
            <React.Fragment key={item}>
              {idx > 0 ? (
                <span aria-hidden="true" className="text-border">
                  •
                </span>
              ) : null}
              <span className="font-medium text-foreground/85 tabular-nums">
                {item}
              </span>
            </React.Fragment>
          ))}
        </div>
      </Card>

      {isSyncing && (
        <div className="flex items-center gap-2 bg-primary/10 p-4 border border-primary/20 rounded-xl text-foreground text-sm">
          <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
          <span>{t("syncingBalance")}</span>
        </div>
      )}

      {!isSyncing && statusNotice && (
        <div
          className={
            statusNotice.tone === "error"
              ? "flex items-center gap-3 bg-card p-4 border border-destructive/40 border-l-4 border-l-destructive rounded-xl text-destructive text-sm"
              : "flex items-center gap-4 bg-card p-4 border border-emerald-500/40 border-l-4 border-l-emerald-500 rounded-xl text-foreground text-sm"
          }
        >
          {statusNotice.tone === "error" ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <MascotLottie
              variant="coinCelebrate"
              alt={t("balanceLabel")}
              className="h-12 w-12 shrink-0"
            />
          )}
          <span>{statusNotice.message}</span>
        </div>
      )}

      {packages.length === 0 ? (
        <Card className="p-6 text-muted-foreground text-sm">
          {t("noPackages")}
        </Card>
      ) : (
        <div className="space-y-4">
          <div
            className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4 lg:items-stretch"
            data-testid="wallet-pricing-grid"
          >
            {(() => {
              const orderedPackages = [...packages];
              const goldenIndex = orderedPackages.findIndex((pkg) => pkg.id === "organizer_pack");
              const legendIndex = orderedPackages.findIndex((pkg) => pkg.id === "club_pass_monthly");
              if (goldenIndex >= 0 && legendIndex >= 0) {
                [orderedPackages[goldenIndex], orderedPackages[legendIndex]] =
                  [orderedPackages[legendIndex], orderedPackages[goldenIndex]];
              }
              return orderedPackages;
            })().map((pkg) => {
              const isSelected = selectedPriceId === pkg.priceId;
              const isSubscription = pkg.kind === "SUBSCRIPTION";
              const isSubscribedCard =
                isSubscription && billingStatus.hasActiveSubscription;
              const meta = isKnownPackId(pkg.id)
                ? PACK_VISUAL_META[pkg.id]
                : {
                    discountBadge: null,
                    isHero: isSubscription,
                    renderIcon: (className?: string) => (
                      <Coins className={className} />
                    )
                  };

              const packName = isKnownPackId(pkg.id)
                ? t(`packs.${pkg.id}.name`)
                : `${pkg.coinsAmount} ${t("coinsUnit")}`;
              const bullets = isKnownPackId(pkg.id)
                ? [
                    t(`packs.${pkg.id}.bullet1`),
                    t(`packs.${pkg.id}.bullet2`),
                    t(`packs.${pkg.id}.bullet3`)
                  ]
                : [
                    isSubscription
                      ? t("subscriptionBenefit")
                      : t("oneTimeDescription")
                  ];

              const formattedPrice = formatMoney(
                pkg.displayPriceCents,
                pkg.currency,
                locale
              );
              const perCoinCents = Math.round(
                pkg.displayPriceCents / Math.max(1, pkg.coinsAmount)
              );
              const formattedPerCoin = formatMoney(
                perCoinCents,
                pkg.currency,
                locale
              );
              const formattedPeriodDate =
                isSubscribedCard && billingStatus.currentPeriodEnd
                  ? dateFormatter.format(new Date(billingStatus.currentPeriodEnd))
                  : null;

              return (
                <Card
                  key={pkg.id}
                  data-testid={`wallet-pack-${pkg.id}`}
                  className={cn(
                    "relative flex flex-col justify-between overflow-visible p-5 transition-all",
                    isSubscribedCard
                      ? "border-emerald-400/75 bg-gradient-to-b from-[#0E2B2A] via-card to-card ring-1 ring-emerald-400/35 shadow-[0_14px_38px_-14px_rgba(16,185,129,0.35)] [.light_&]:from-[#dcecdf] [.light_&]:via-card [.light_&]:to-card [.light_&]:border-emerald-700/40"
                      : meta.isHero
                        ? "border-amber-400/75 bg-gradient-to-b from-[#132645] via-card to-card ring-1 ring-amber-400/35 shadow-[0_14px_38px_-14px_rgba(255,183,3,0.4)] [.light_&]:from-[#f4e7c9] [.light_&]:via-card [.light_&]:to-card [.light_&]:border-amber-700/40"
                        : "border-border hover:border-primary/50"
                  )}
                >
                  {meta.isHero ? (
                    <div
                      className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-200/80 bg-[#FFB703] px-3 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider text-slate-950 shadow-md"
                      data-testid="wallet-best-value-ribbon"
                    >
                      {t("packBadges.bestValueRibbon")}
                    </div>
                  ) : null}

                  <div className="space-y-4">
                    {/* Top row: type badge + active/discount pill */}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <Badge
                        variant={isSubscription ? "default" : "secondary"}
                        className={cn(
                          "text-[10px] font-bold tracking-wider",
                          isSubscription
                            ? "border-amber-400/40 bg-amber-500/15 text-amber-300 [.light_&]:text-amber-900"
                            : "border-blue-400/30 bg-blue-500/10 text-blue-300 [.light_&]:text-blue-800"
                        )}
                      >
                        {isSubscription
                          ? t("packBadges.subscription")
                          : t("packBadges.oneTime")}
                      </Badge>

                      <div className="flex items-center gap-1.5">
                        {isSubscribedCard ? (
                          <Badge
                            variant="outline"
                            data-testid="wallet-subscription-active-badge"
                            className="border-emerald-400/60 bg-emerald-500/20 font-display text-[11px] font-extrabold uppercase tracking-wider text-emerald-300 [.light_&]:text-emerald-800"
                          >
                            {t("subscription.activeBadge")}
                          </Badge>
                        ) : null}

                        {meta.discountBadge ? (
                          <Badge
                            variant="outline"
                            className={cn(
                              "font-display text-xs font-extrabold tabular-nums",
                              meta.isHero
                                ? "border-amber-400/60 bg-amber-500/20 text-[#FFB703] [.light_&]:text-amber-900"
                                : "border-emerald-500/45 bg-emerald-500/15 text-emerald-300 [.light_&]:text-emerald-800"
                            )}
                          >
                            {meta.discountBadge}
                          </Badge>
                        ) : null}
                      </div>
                    </div>

                    {/* Title row: sport icon + playful pack name */}
                    <div className="flex items-center gap-2.5">
                      <div
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
                          meta.isHero
                            ? "border-amber-400/50 bg-amber-500/15 text-[#FFB703] [.light_&]:text-amber-800"
                            : "border-blue-500/30 bg-blue-500/15 text-sky-400 [.light_&]:text-blue-800"
                        )}
                      >
                        {meta.renderIcon("h-4 w-4")}
                      </div>
                      <h2 className="font-heading text-lg font-bold leading-tight text-foreground">
                        {packName}
                      </h2>
                    </div>

                    {/* Hero value: condensed coin count + localized price + unit cost */}
                    <div className="rounded-xl border border-border/70 bg-background/50 p-3.5">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-display text-4xl font-extrabold leading-none tracking-tight text-foreground tabular-nums">
                          {pkg.coinsAmount}
                        </span>
                        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {t("coinsUnit")}
                          {isSubscription ? t("packBadges.perMonth") : ""}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-1.5 border-t border-border/50 pt-2">
                        <span
                          className={cn(
                            "font-display text-xl font-extrabold tabular-nums",
                            meta.isHero ? "text-[#FFB703] [.light_&]:text-amber-800" : "text-foreground"
                          )}
                        >
                          {formattedPrice}
                          {isSubscription ? (
                            <span className="text-xs font-semibold text-muted-foreground">
                              {t("packBadges.perMonth")}
                            </span>
                          ) : null}
                        </span>
                        <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                          {t("packBadges.perCoin", { price: formattedPerCoin })}
                        </span>
                      </div>
                    </div>

                    {formattedPeriodDate ? (
                      <div
                        className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300 [.light_&]:text-emerald-800"
                        data-testid="wallet-subscription-period"
                      >
                        <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {billingStatus.cancelAtPeriodEnd
                            ? t("subscription.cancelsOn", {
                                date: formattedPeriodDate
                              })
                            : t("subscription.renewsOn", {
                                date: formattedPeriodDate
                              })}
                        </span>
                      </div>
                    ) : null}

                    {/* Practical bullets */}
                    <ul className="space-y-1.5 text-xs text-muted-foreground">
                      {bullets.map((bullet) => (
                        <li key={bullet} className="flex items-start gap-2">
                          <Check
                            className={cn(
                              "mt-0.5 h-3.5 w-3.5 shrink-0",
                              meta.isHero ? "text-[#FFB703] [.light_&]:text-amber-800" : "text-emerald-400 [.light_&]:text-emerald-700"
                            )}
                          />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {isSubscribedCard ? (
                    <TactileButton
                      className="mt-6 w-full gap-2 border-emerald-700 bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                      tone="amber"
                      disabled={isOpeningPortal}
                      onClick={() => void openCustomerPortal()}
                      data-testid="wallet-manage-subscription-button"
                    >
                      {isOpeningPortal ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CreditCard className="h-4 w-4" />
                      )}
                      <span>
                        {isOpeningPortal
                          ? t("portal.opening")
                          : t("subscription.manageCta")}
                      </span>
                    </TactileButton>
                  ) : (
                    <TactileButton
                      className={cn(
                        "mt-6 w-full gap-2",
                        !isSelected &&
                          meta.isHero &&
                          "bg-[#FFB703] border-[#B47B00] hover:bg-[#FFC433] text-slate-950"
                      )}
                      tone={isSelected ? "slate" : meta.isHero ? "amber" : "blue"}
                      onClick={() =>
                        setSelectedPriceId(isSelected ? null : pkg.priceId)
                      }
                      data-testid={`wallet-select-pack-${pkg.id}`}
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>
                        {isSelected
                          ? t("closeCheckout")
                          : isSubscription
                            ? t("subscription.subscribeCta")
                            : t("buyCoins")}
                      </span>
                    </TactileButton>
                  )}
                </Card>
              );
            })}
          </div>

          {/* Trust Footer & Support Note */}
          <div className="space-y-2.5">
            <div
              className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-xl border border-border/60 bg-card/60 px-4 py-3 text-xs text-muted-foreground"
              data-testid="wallet-trust-footer"
            >
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <span>{t("trust.stripeSecure")}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-[#FFB703]" />
                <span>{t("trust.instantDelivery")}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <InfinityIcon className="h-4 w-4 text-brand-lime [.light_&]:text-brand-lime-ink" />
                <span>{t("trust.noExpiry")}</span>
              </span>
            </div>

            <p
              className="text-center text-xs text-muted-foreground"
              data-testid="wallet-support-note"
            >
              {t.rich("trust.portalAndRefundNote", {
                supportLink: (chunks) => (
                  <Link
                    href="/support"
                    className="font-medium text-primary underline underline-offset-4 hover:text-primary/80"
                  >
                    {chunks}
                  </Link>
                )
              })}
            </p>
          </div>
        </div>
      )}

      {selectedPriceId && typeof document !== "undefined"
        ? createPortal(
            <div
              className="fixed inset-0 z-[100] m-0 h-[100dvh] w-full overflow-y-auto overscroll-contain bg-[#0B172B] sm:bg-slate-950/75 sm:backdrop-blur-sm"
              role="dialog"
              aria-modal="true"
              aria-labelledby="wallet-checkout-modal-title"
              data-testid="wallet-checkout-modal"
              data-lenis-prevent
              onClick={() => setSelectedPriceId(null)}
            >
              <div className="flex min-h-full w-full items-stretch justify-center p-0 sm:items-center sm:p-6">
                <div
                  className="flex min-h-[100dvh] w-full flex-col overflow-visible bg-[#0F1E36] sm:min-h-0 sm:max-w-lg sm:rounded-xl sm:border sm:border-white/10 sm:shadow-2xl"
                  data-testid="wallet-checkout-modal-card"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-white/10 bg-[#0F1E36] px-4 py-3.5 sm:static sm:rounded-t-xl sm:px-6 sm:py-4">
                    <div className="min-w-0">
                      <h2
                        id="wallet-checkout-modal-title"
                        className="truncate font-heading text-base font-bold text-slate-50"
                      >
                        {t("checkoutHeading")}
                        {selectedPackageTitle ? ` · ${selectedPackageTitle}` : ""}
                      </h2>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedPriceId(null)}
                      data-testid="wallet-checkout-close"
                      className="h-8 w-8 shrink-0 rounded-lg p-0 text-slate-300 hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <div
                    className="w-full min-w-0 flex-1 overflow-visible bg-[#0B172B] px-3 pt-4 pb-16 sm:flex-none sm:rounded-b-xl sm:p-6"
                    data-testid="wallet-checkout-modal-body"
                  >
                    <StripeEmbeddedCheckout
                      priceId={selectedPriceId}
                      locale={checkoutLocale}
                      loadingLabel={t("loadingCheckout")}
                      errorLabel={t("checkoutError")}
                      alreadySubscribedLabel={t(
                        "subscription.alreadyActiveError"
                      )}
                      linkedAccountLabel={
                        billingStatus.customerEmail ||
                        billingStatus.customerName
                          ? t("checkout.linkedToAccount", {
                              account:
                                billingStatus.customerName &&
                                billingStatus.customerEmail
                                  ? `${billingStatus.customerName} (${billingStatus.customerEmail})`
                                  : (billingStatus.customerEmail ??
                                    billingStatus.customerName ??
                                    "")
                            })
                          : null
                      }
                      errorMessages={{
                        attemptFailed: t("checkout.errors.attemptFailed"),
                        pixBlockedHint: t("checkout.errors.pixBlockedHint"),
                        cardDeclined: t("checkout.errors.cardDeclined"),
                        insufficientFunds: t(
                          "checkout.errors.insufficientFunds"
                        ),
                        expiredCard: t("checkout.errors.expiredCard"),
                        incorrectCvc: t("checkout.errors.incorrectCvc"),
                        processingError: t("checkout.errors.processingError")
                      }}
                      getToken={getToken}
                      onPaymentSuccess={syncSessionBalance}
                    />
                  </div>
                </div>
              </div>
            </div>,
            document.body
          )
        : null}

      <WalletPaymentsCard
        items={paymentItems}
        hasActiveSubscription={billingStatus.hasActiveSubscription}
        isOpeningPortal={isOpeningPortal}
        onOpenPortal={openCustomerPortal}
        onPaymentUpdated={handlePaymentUpdated}
        getToken={getToken}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5">
          <WalletTransferCard
            currentBalance={currentBalance}
            getToken={getToken}
            onTransferSuccess={handleTransferSuccess}
          />
        </div>
        <div className="lg:col-span-7">
          <WalletHistoryCard
            items={historyItems}
            nextCursor={historyNextCursor}
            isLoadingMore={isLoadingMoreHistory}
            onLoadMore={loadMoreHistory}
          />
        </div>
      </div>
    </div>
  );
};
