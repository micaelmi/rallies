"use client";

import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  CreditCard,
  ExternalLink,
  Loader2,
  Receipt,
  RotateCcw,
  X
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getApiBaseUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
import type {
  BillingPaymentItemView,
  BillingPaymentStatus
} from "./wallet-types";

type WalletPaymentsCardProps = {
  items: BillingPaymentItemView[];
  hasActiveSubscription: boolean;
  isOpeningPortal: boolean;
  onOpenPortal: () => Promise<void>;
  onPaymentUpdated: (updated: BillingPaymentItemView) => void;
  getToken?: () => Promise<string | null>;
};

const defaultGetToken = async (): Promise<string | null> => null;

const KNOWN_PACK_IDS = new Set([
  "starter_pack",
  "pro_pack",
  "organizer_pack",
  "club_pass_monthly"
]);

function getStatusBadgeClasses(status: BillingPaymentStatus): string {
  switch (status) {
    case "PAID":
      return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 [.light_&]:text-emerald-800";
    case "PENDING":
      return "border-amber-500/40 bg-amber-500/15 text-amber-300 [.light_&]:text-amber-900";
    case "REFUND_REQUESTED":
      return "border-sky-500/40 bg-sky-500/15 text-sky-300 [.light_&]:text-sky-800";
    case "REFUNDED":
      return "border-slate-500/40 bg-slate-500/15 text-slate-300";
    case "FAILED":
      return "border-rose-500/40 bg-rose-500/15 text-rose-300";
  }
}

export const WalletPaymentsCard: React.FC<WalletPaymentsCardProps> = ({
  items,
  hasActiveSubscription,
  isOpeningPortal,
  onOpenPortal,
  onPaymentUpdated,
  getToken = defaultGetToken
}) => {
  const t = useTranslations("wallet");
  const locale = useLocale();
  const [refundTarget, setRefundTarget] =
    useState<BillingPaymentItemView | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [isSubmittingRefund, setIsSubmittingRefund] = useState(false);
  const [refundError, setRefundError] = useState<string | null>(null);
  const [refundNotice, setRefundNotice] = useState<string | null>(null);

  const intlLocale = locale === "pt-BR" ? "pt-BR" : "en-US";
  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(intlLocale, {
        dateStyle: "medium",
        timeStyle: "short"
      }),
    [intlLocale]
  );

  const formatAmount = (amountCents: number, currency: string) =>
    new Intl.NumberFormat(intlLocale, {
      style: "currency",
      currency: currency.toUpperCase() || "BRL",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amountCents / 100);

  const getPackLabel = (payment: BillingPaymentItemView) => {
    if (payment.packageId && KNOWN_PACK_IDS.has(payment.packageId)) {
      return t(`packs.${payment.packageId}.name` as Parameters<typeof t>[0]);
    }
    return payment.kind === "SUBSCRIPTION"
      ? t("subscriptionBadge")
      : t("oneTimeBadge");
  };

  const handleConfirmRefund = async () => {
    if (!refundTarget || isSubmittingRefund) {
      return;
    }

    setIsSubmittingRefund(true);
    setRefundError(null);
    setRefundNotice(null);

    try {
      const token = await getToken();
      const response = await fetch(
        `${getApiBaseUrl()}/billing/payments/${encodeURIComponent(refundTarget.id)}/refund-request`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            ...(refundReason.trim().length > 0
              ? { reason: refundReason.trim() }
              : {})
          })
        }
      );

      if (!response.ok) {
        throw new Error(`Refund request failed (${response.status})`);
      }

      const data = (await response.json()) as {
        payment: BillingPaymentItemView;
      };
      onPaymentUpdated(data.payment);
      setRefundTarget(null);
      setRefundReason("");
      setRefundNotice(t("payments.refundModal.success"));
    } catch {
      setRefundError(t("payments.refundModal.error"));
    } finally {
      setIsSubmittingRefund(false);
    }
  };

  return (
    <>
      <Card
        className="flex flex-col border-t-2 border-t-sky-500/70 p-6"
        data-testid="wallet-payments-card"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/15 text-sky-400 [.light_&]:text-sky-800">
                <Receipt className="h-4 w-4" />
              </div>
              <h2 className="font-heading text-lg font-bold text-foreground">
                {t("payments.title")}
              </h2>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("payments.subtitle")}
            </p>
          </div>

          {hasActiveSubscription ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isOpeningPortal}
              onClick={() => void onOpenPortal()}
              className="gap-1.5 text-xs"
            >
              {isOpeningPortal ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CreditCard className="h-3.5 w-3.5 text-brand-lime [.light_&]:text-brand-lime-ink" />
              )}
              <span>{t("payments.manageSubscription")}</span>
            </Button>
          ) : null}
        </div>

        {refundNotice ? (
          <div
            className="mt-4 rounded-xl border border-sky-500/35 bg-sky-500/10 px-3.5 py-2.5 text-xs font-medium text-sky-200"
            data-testid="wallet-payment-refund-notice"
          >
            {refundNotice}
          </div>
        ) : null}

        <div className="mt-5">
          {items.length === 0 ? (
            <div
              className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border px-4 py-8 text-center"
              data-testid="wallet-payments-empty"
            >
              <p className="text-sm font-semibold text-foreground">
                {t("payments.emptyTitle")}
              </p>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                {t("payments.emptyDescription")}
              </p>
            </div>
          ) : (
            <ScrollArea
              className="max-h-[380px]"
              viewportClassName="max-h-[380px] pr-3"
              viewportTestId="wallet-payments-scroll"
            >
              <ul className="space-y-3" data-testid="wallet-payments-list">
                {items.map((payment) => (
                  <li
                    key={payment.id}
                    data-testid={`wallet-payment-item-${payment.id}`}
                    className="flex flex-col gap-3 rounded-xl border border-border/80 bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {getPackLabel(payment)}
                        </span>
                        <Badge
                          variant="secondary"
                          className="text-[10px] font-bold tracking-wider"
                        >
                          {payment.kind === "SUBSCRIPTION"
                            ? t("packBadges.subscription")
                            : t("packBadges.oneTime")}
                        </Badge>
                        <Badge
                          variant="outline"
                          data-testid={`wallet-payment-status-${payment.id}`}
                          className={cn(
                            "text-[10px] font-bold uppercase tracking-wider",
                            getStatusBadgeClasses(payment.status)
                          )}
                        >
                          {t(
                            `payments.status.${payment.status}` as Parameters<
                              typeof t
                            >[0]
                          )}
                        </Badge>
                      </div>

                      <p className="text-xs text-muted-foreground tabular-nums">
                        {dateFormatter.format(new Date(payment.createdAt))}
                        {payment.coinsAmount > 0
                          ? ` · ${payment.coinsAmount} ${t("coinsUnit")}`
                          : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                      <span className="font-display text-lg font-extrabold text-foreground tabular-nums">
                        {formatAmount(payment.amountCents, payment.currency)}
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {payment.receiptUrl ? (
                          <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 text-xs"
                          >
                            <a
                              href={payment.receiptUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-testid={`wallet-payment-receipt-${payment.id}`}
                            >
                              <span>{t("payments.receiptLink")}</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </Button>
                        ) : null}

                        {payment.kind === "SUBSCRIPTION" &&
                        hasActiveSubscription ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isOpeningPortal}
                            onClick={() => void onOpenPortal()}
                            className="h-8 gap-1.5 text-xs"
                          >
                            <CreditCard className="h-3 w-3" />
                            <span>{t("payments.manageSubscription")}</span>
                          </Button>
                        ) : null}

                        {payment.canRequestRefund ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setRefundTarget(payment);
                              setRefundReason("");
                              setRefundError(null);
                            }}
                            data-testid={`wallet-payment-refund-btn-${payment.id}`}
                            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>{t("payments.requestRefund")}</span>
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </ScrollArea>
          )}
        </div>
      </Card>

      {refundTarget && typeof document !== "undefined"
        ? createPortal(
            <div
              className="fixed inset-0 z-[100] overflow-y-auto overscroll-contain bg-slate-950/75 backdrop-blur-sm"
              role="dialog"
              aria-modal="true"
              data-testid="wallet-refund-modal"
              data-lenis-prevent
              onClick={() => {
                if (!isSubmittingRefund) setRefundTarget(null);
              }}
            >
              <div className="flex min-h-full items-center justify-center p-4">
                <div
                  className="w-full max-w-md rounded-xl border border-white/10 bg-[#0F1E36] p-5 shadow-2xl"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-heading text-base font-bold text-slate-50">
                        {t("payments.refundModal.title")}
                      </h3>
                      <p className="mt-1 text-xs text-slate-300">
                        {getPackLabel(refundTarget)} ·{" "}
                        {formatAmount(
                          refundTarget.amountCents,
                          refundTarget.currency
                        )}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isSubmittingRefund}
                      onClick={() => setRefundTarget(null)}
                      className="h-8 w-8 p-0 text-slate-300 hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-slate-300">
                    {t("payments.refundModal.description")}
                  </p>

                  <div className="mt-4 space-y-1.5">
                    <label
                      htmlFor="wallet-refund-reason-input"
                      className="block text-xs font-medium text-slate-200"
                    >
                      {t("payments.refundModal.reasonLabel")}
                    </label>
                    <textarea
                      id="wallet-refund-reason-input"
                      rows={3}
                      maxLength={500}
                      value={refundReason}
                      onChange={(event) => setRefundReason(event.target.value)}
                      placeholder={t("payments.refundModal.reasonPlaceholder")}
                      data-testid="wallet-refund-reason"
                      className="w-full rounded-lg border border-border bg-[#0B172B] px-3 py-2 text-sm text-foreground [.light_&]:bg-background placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                    />
                  </div>

                  {refundError ? (
                    <div className="mt-3 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/15 p-2.5 text-xs text-destructive">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{refundError}</span>
                    </div>
                  ) : null}

                  <div className="mt-5 flex items-center justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isSubmittingRefund}
                      onClick={() => setRefundTarget(null)}
                    >
                      {t("payments.refundModal.cancel")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={isSubmittingRefund}
                      onClick={() => void handleConfirmRefund()}
                      data-testid="wallet-refund-confirm"
                      className="gap-1.5"
                    >
                      {isSubmittingRefund ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : null}
                      <span>
                        {isSubmittingRefund
                          ? t("payments.refundModal.submitting")
                          : t("payments.refundModal.confirm")}
                      </span>
                    </Button>
                  </div>
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
};
