"use client";

import React, { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, History, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { WalletLedgerEntryView } from "./wallet-types";

type WalletHistoryFilter = "ALL" | "CREDIT" | "DEBIT";

type WalletHistoryCardProps = {
  items: WalletLedgerEntryView[];
  nextCursor: string | null;
  isLoadingMore: boolean;
  onLoadMore: () => Promise<void>;
};

const REFERENCE_TYPE_KEY_MAP: Record<string, string> = {
  STRIPE_PURCHASE: "stripePurchase",
  STRIPE_SUBSCRIPTION: "stripeSubscription",
  PROFILE_COMPLETION_REWARD: "profileReward",
  CLUB_CREATE: "clubFee",
  CLUB_TIER_UPGRADE: "clubFee",
  CLUB_RENEWAL: "clubFee",
  EVENT_PUBLISH: "eventPublish",
  EVENT_BOOST: "eventBoost",
  BROADCAST_UNLOCK: "broadcastUnlock",
  LEAGUE_CREATE: "leagueFee",
  LEAGUE_STAGE_CREATE: "leagueFee",
  LEAGUE_RENEWAL: "leagueFee",
  TOURNAMENT_CREATE: "tournamentFee",
  ADMIN_ADJUSTMENT: "adminAdjustment",
  ADMIN_GRANT: "adminAdjustment"
};

function getEntryTitle(
  entry: WalletLedgerEntryView,
  t: ReturnType<typeof useTranslations<"wallet">>
): { title: string; subtitle: string | null } {
  const refType = entry.referenceType ?? "";
  const description = entry.description?.trim() || null;

  if (refType === "TRANSFER_OUT") {
    return {
      title: description
        ? t("history.types.transferOut", { target: description })
        : t("history.types.transferOutGeneric"),
      subtitle: null
    };
  }

  if (refType === "TRANSFER_IN") {
    return {
      title: description
        ? t("history.types.transferIn", { source: description })
        : t("history.types.transferInGeneric"),
      subtitle: null
    };
  }

  const mappedKey = REFERENCE_TYPE_KEY_MAP[refType];
  if (mappedKey) {
    return {
      title: t(`history.types.${mappedKey}` as Parameters<typeof t>[0]),
      subtitle: description
    };
  }

  return {
    title:
      entry.type === "CREDIT"
        ? t("history.types.genericCredit")
        : t("history.types.genericDebit"),
    subtitle: description
  };
}

export const WalletHistoryCard: React.FC<WalletHistoryCardProps> = ({
  items,
  nextCursor,
  isLoadingMore,
  onLoadMore
}) => {
  const t = useTranslations("wallet");
  const locale = useLocale();
  const [filter, setFilter] = useState<WalletHistoryFilter>("ALL");

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "pt-BR" ? "pt-BR" : "en-US", {
        dateStyle: "medium",
        timeStyle: "short"
      }),
    [locale]
  );

  const filteredItems = useMemo(() => {
    if (filter === "ALL") {
      return items;
    }
    return items.filter((item) => item.type === filter);
  }, [filter, items]);

  const filters: Array<{
    key: WalletHistoryFilter;
    label: string;
    testId: string;
  }> = [
    { key: "ALL", label: t("history.filterAll"), testId: "wallet-history-filter-all" },
    {
      key: "CREDIT",
      label: t("history.filterCredit"),
      testId: "wallet-history-filter-credit"
    },
    {
      key: "DEBIT",
      label: t("history.filterDebit"),
      testId: "wallet-history-filter-debit"
    }
  ];

  return (
    <Card
      className="flex flex-col border-t-2 border-t-emerald-500/60 p-6"
      data-testid="wallet-history-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/15 text-emerald-400 [.light_&]:text-emerald-700">
              <History className="h-4 w-4" />
            </div>
            <h2 className="font-heading text-lg font-bold text-foreground">
              {t("history.title")}
            </h2>
          </div>
          <p className="text-xs text-muted-foreground">{t("history.subtitle")}</p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-border bg-muted/40 p-1">
          {filters.map((option) => {
            const active = filter === option.key;
            return (
              <button
                key={option.key}
                type="button"
                onClick={() => setFilter(option.key)}
                data-testid={option.testId}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 flex-1">
        {filteredItems.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border px-4 py-10 text-center"
            data-testid="wallet-history-empty"
          >
            <p className="text-sm font-semibold text-foreground">
              {items.length === 0
                ? t("history.emptyTitle")
                : t("history.emptyFilter")}
            </p>
            {items.length === 0 ? (
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                {t("history.emptyDescription")}
              </p>
            ) : null}
          </div>
        ) : (
          <ScrollArea
            className="max-h-[360px]"
            data-lenis-prevent-wheel
            viewportClassName="max-h-[360px] pr-3"
            viewportTestId="wallet-history-scroll"
          >
            <ul className="space-y-2.5" data-testid="wallet-history-list">
              {filteredItems.map((entry) => {
                const isCredit = entry.type === "CREDIT";
                const { title, subtitle } = getEntryTitle(entry, t);

                return (
                  <li
                    key={entry.id}
                    data-testid={`wallet-history-item-${entry.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-muted/30 px-3.5 py-3 transition-colors hover:border-border"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border",
                          isCredit
                            ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-400 [.light_&]:text-emerald-700"
                            : "border-rose-500/35 bg-rose-500/15 text-rose-400 [.light_&]:text-rose-700"
                        )}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {title}
                        </p>
                        <p className="truncate text-xs text-muted-foreground tabular-nums">
                          {dateFormatter.format(new Date(entry.createdAt))}
                          {subtitle ? ` · ${subtitle}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <span
                        className={cn(
                          "font-display text-base font-extrabold tabular-nums",
                          isCredit ? "text-emerald-400 [.light_&]:text-emerald-700" : "text-rose-400 [.light_&]:text-rose-700"
                        )}
                      >
                        {isCredit ? `+${entry.amount}` : `-${entry.amount}`}
                      </span>
                      <span className="ml-1 text-[11px] font-medium text-muted-foreground">
                        {t("coinsUnit")}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </ScrollArea>
        )}

        {nextCursor ? (
          <div className="mt-4 flex justify-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoadingMore}
              onClick={() => void onLoadMore()}
              data-testid="wallet-history-load-more"
              className="gap-1.5"
            >
              {isLoadingMore ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : null}
              <span>
                {isLoadingMore ? t("history.loadingMore") : t("history.loadMore")}
              </span>
            </Button>
          </div>
        ) : null}
      </div>
    </Card>
  );
};
