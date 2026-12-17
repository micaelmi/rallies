"use client";

import React from "react";
import { useAuth } from "@clerk/nextjs";
import {
  WalletPackagesClient,
  type BillingPackageView
} from "./wallet-packages-client";
import type {
  BillingPaymentItemView,
  BillingStatusView,
  WalletLedgerEntryView
} from "./wallet-types";

type ClerkWalletPackagesClientProps = {
  balance: number;
  packages: BillingPackageView[];
  initialHistory?: WalletLedgerEntryView[];
  initialNextCursor?: string | null;
  initialBillingStatus?: BillingStatusView;
  initialPayments?: BillingPaymentItemView[];
};

export const ClerkWalletPackagesClient: React.FC<
  ClerkWalletPackagesClientProps
> = ({
  balance,
  packages,
  initialHistory,
  initialNextCursor,
  initialBillingStatus,
  initialPayments
}) => {
  const { getToken } = useAuth();

  return (
    <WalletPackagesClient
      balance={balance}
      packages={packages}
      initialHistory={initialHistory}
      initialNextCursor={initialNextCursor}
      initialBillingStatus={initialBillingStatus}
      initialPayments={initialPayments}
      getToken={getToken}
    />
  );
};
