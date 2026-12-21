"use client";

import React, { useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Send
} from "lucide-react";
import { useTranslations } from "next-intl";
import { UsernameAutocompleteInput } from "@/components/leagues/username-autocomplete-input";
import { TactileButton } from "@/components/shared/tactile-button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getApiBaseUrl } from "@/lib/api/config";
import type { WalletTransferResponseView } from "./wallet-types";

type WalletTransferCardProps = {
  currentBalance: number;
  getToken: () => Promise<string | null>;
  onTransferSuccess: (result: WalletTransferResponseView) => void;
};

const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,30}$/;

function resolveTransferErrorMessage(
  code: string | undefined,
  t: ReturnType<typeof useTranslations<"wallet">>
): string {
  switch (code) {
    case "TRANSFER_RECIPIENT_NOT_FOUND":
      return t("transfer.errorNotFound");
    case "SELF_TRANSFER_NOT_ALLOWED":
      return t("transfer.errorSelfTransfer");
    case "INSUFFICIENT_BALANCE":
      return t("transfer.errorInsufficient");
    default:
      return t("transfer.errorGeneric");
  }
}

export const WalletTransferCard: React.FC<WalletTransferCardProps> = ({
  currentBalance,
  getToken,
  onTransferSuccess
}) => {
  const t = useTranslations("wallet");
  const confirmWord = t("transfer.confirmWord");

  const [recipientUsername, setRecipientUsername] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const pendingIdempotencyKeyRef = useRef<string | null>(null);

  const cleanRecipient = recipientUsername.trim().replace(/^@+/, "");
  const isRecipientValid = USERNAME_PATTERN.test(cleanRecipient);

  const parsedAmount = Number(amountInput);
  const isPositiveIntAmount =
    amountInput.trim() !== "" &&
    Number.isInteger(parsedAmount) &&
    parsedAmount > 0 &&
    parsedAmount <= 1_000_000;
  const exceedsBalance = isPositiveIntAmount && parsedAmount > currentBalance;
  const isConfirmValid =
    confirmText.trim().toUpperCase() === confirmWord.toUpperCase();

  const canSubmit =
    !isSubmitting &&
    isRecipientValid &&
    isPositiveIntAmount &&
    !exceedsBalance &&
    isConfirmValid;

  const handleRecipientChange = (nextValue: string) => {
    setRecipientUsername(nextValue);
    pendingIdempotencyKeyRef.current = null;
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleAmountChange = (nextValue: string) => {
    setAmountInput(nextValue);
    pendingIdempotencyKeyRef.current = null;
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!pendingIdempotencyKeyRef.current) {
      pendingIdempotencyKeyRef.current = crypto.randomUUID();
    }

    try {
      const token = await getToken();
      const response = await fetch(`${getApiBaseUrl()}/wallet/transfer`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          recipientUsername: cleanRecipient,
          amount: parsedAmount,
          idempotencyKey: pendingIdempotencyKeyRef.current
        })
      });

      const payload = (await response.json().catch(() => null)) as
        | WalletTransferResponseView
        | { error?: { code?: string } }
        | null;

      if (!response.ok) {
        pendingIdempotencyKeyRef.current = null;
        const code =
          payload && "error" in payload ? payload.error?.code : undefined;
        setErrorMessage(resolveTransferErrorMessage(code, t));
        return;
      }

      const result = payload as WalletTransferResponseView;
      pendingIdempotencyKeyRef.current = null;
      setRecipientUsername("");
      setAmountInput("");
      setConfirmText("");
      setSuccessMessage(
        t("transfer.successMessage", {
          amount: result.entry.amount,
          username: result.recipient.username
        })
      );
      onTransferSuccess(result);
    } catch {
      setErrorMessage(t("transfer.errorGeneric"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card
      className="border-t-2 border-t-blue-500/70 p-6"
      data-testid="wallet-transfer-card"
    >
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-500/30 bg-blue-500/15 text-blue-400 [.light_&]:text-blue-700">
            <Send className="h-4 w-4" />
          </div>
          <h2 className="font-heading text-lg font-bold text-foreground">
            {t("transfer.title")}
          </h2>
        </div>
        <p className="text-xs text-muted-foreground">{t("transfer.subtitle")}</p>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("transfer.recipientLabel")}
          </label>
          <UsernameAutocompleteInput
            value={recipientUsername}
            onChange={handleRecipientChange}
            disabled={isSubmitting}
            excludeSelf={true}
            placeholder={t("transfer.recipientPlaceholder")}
            testIdPrefix="wallet-transfer-recipient"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="wallet-transfer-amount-input"
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              {t("transfer.amountLabel")}
            </label>
            <span className="text-xs font-medium text-amber-400 [.light_&]:text-amber-800 tabular-nums">
              {t("transfer.availableBalance", { balance: currentBalance })}
            </span>
          </div>
          <Input
            id="wallet-transfer-amount-input"
            type="number"
            min={1}
            max={1_000_000}
            step={1}
            inputMode="numeric"
            disabled={isSubmitting}
            value={amountInput}
            onChange={(e) => handleAmountChange(e.target.value)}
            placeholder={t("transfer.amountPlaceholder")}
            className="font-display text-base font-bold tabular-nums"
            data-testid="wallet-transfer-amount"
          />
          {exceedsBalance ? (
            <p className="text-xs font-medium text-destructive">
              {t("transfer.insufficientInline")}
            </p>
          ) : null}
        </div>

        <div
          className="flex items-start gap-2.5 rounded-xl border border-amber-500/45 bg-amber-500/10 p-3.5 text-xs"
          data-testid="wallet-transfer-irreversible-warning"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400 [.light_&]:text-amber-800" />
          <div className="space-y-0.5">
            <p className="font-semibold text-amber-300 [.light_&]:text-amber-900">
              {t("transfer.irreversibleTitle")}
            </p>
            <p className="leading-relaxed text-amber-200/85 [.light_&]:text-amber-900">
              {t("transfer.irreversibleDescription")}
            </p>
          </div>
        </div>

        {isRecipientValid && isPositiveIntAmount && !exceedsBalance ? (
          <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs font-medium text-foreground">
            {t("transfer.summaryPreview", {
              amount: parsedAmount,
              username: cleanRecipient
            })}
          </p>
        ) : null}

        <div className="space-y-1.5">
          <label
            htmlFor="wallet-transfer-confirm-input"
            className="block text-xs font-semibold text-foreground"
          >
            {t("transfer.confirmLabel", { word: confirmWord })}
          </label>
          <Input
            id="wallet-transfer-confirm-input"
            type="text"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            disabled={isSubmitting}
            value={confirmText}
            onChange={(e) => {
              setConfirmText(e.target.value);
              setErrorMessage(null);
            }}
            placeholder={t("transfer.confirmPlaceholder", { word: confirmWord })}
            data-testid="wallet-transfer-confirm-input"
          />
        </div>

        {errorMessage ? (
          <div
            className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
            data-testid="wallet-transfer-error"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {successMessage ? (
          <div
            className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-300 [.light_&]:text-emerald-800"
            data-testid="wallet-transfer-success"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400 [.light_&]:text-emerald-700" />
            <span>{successMessage}</span>
          </div>
        ) : null}

        <TactileButton
          type="submit"
          tone="amber"
          className="w-full gap-2"
          disabled={!canSubmit}
          data-testid="wallet-transfer-submit"
        >
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          <span>
            {isSubmitting
              ? t("transfer.submittingButton")
              : t("transfer.submitButton")}
          </span>
        </TactileButton>
      </form>
    </Card>
  );
};
