import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { PageFrame } from "@/components/shared/page-frame";
import { ClerkWalletPackagesClient } from "@/components/wallet/clerk-wallet-packages-client";
import {
  WalletPackagesClient,
  type BillingPackageView
} from "@/components/wallet/wallet-packages-client";
import type {
  BillingPaymentItemView,
  BillingPaymentsResponseView,
  BillingStatusView,
  WalletHistoryResponseView,
  WalletLedgerEntryView
} from "@/components/wallet/wallet-types";
import { getApiBaseUrl } from "@/lib/api/config";

type WalletPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

async function AuthenticatedWalletView({ locale }: { locale: string }) {
  let balance = 0;
  let initialHistory: WalletLedgerEntryView[] = [];
  let initialNextCursor: string | null = null;
  let initialBillingStatus: BillingStatusView = {
    hasCustomer: false,
    hasActiveSubscription: false,
    subscriptionStatus: null,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    customerEmail: null,
    customerName: null
  };
  let initialPayments: BillingPaymentItemView[] = [];
  let token: string | null = null;
  const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

  if (hasClerk) {
    const { getToken } = await auth.protect();
    token = await getToken();
    if (!token) {
      redirect(`/${locale}/sign-in`);
    }
  }

  const [balanceRes, historyRes, packagesRes, billingStatusRes, paymentsRes] =
    await Promise.all([
      token || !hasClerk
        ? fetch(`${getApiBaseUrl()}/wallet/balance`, {
            headers: {
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
              "x-locale": locale
            },
            cache: "no-store"
          }).catch(() => null)
        : Promise.resolve(null),
      token || !hasClerk
        ? fetch(`${getApiBaseUrl()}/wallet/history?limit=15`, {
            headers: {
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
              "x-locale": locale
            },
            cache: "no-store"
          }).catch(() => null)
        : Promise.resolve(null),
      fetch(`${getApiBaseUrl()}/billing/packages`, {
        headers: { "x-locale": locale },
        cache: "no-store"
      }).catch(() => null),
      token || !hasClerk
        ? fetch(`${getApiBaseUrl()}/billing/status`, {
            headers: {
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
              "x-locale": locale
            },
            cache: "no-store"
          }).catch(() => null)
        : Promise.resolve(null),
      token || !hasClerk
        ? fetch(`${getApiBaseUrl()}/billing/payments`, {
            headers: {
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
              "x-locale": locale
            },
            cache: "no-store"
          }).catch(() => null)
        : Promise.resolve(null)
    ]);

  if (balanceRes?.ok) {
    const data = (await balanceRes.json().catch(() => null)) as {
      balance: number;
    } | null;
    if (data) {
      balance = data.balance;
    }
  }

  if (historyRes?.ok) {
    const data = (await historyRes
      .json()
      .catch(() => null)) as WalletHistoryResponseView | null;
    if (data) {
      initialHistory = data.items ?? [];
      initialNextCursor = data.nextCursor ?? null;
    }
  }

  let packages: BillingPackageView[] = [];
  if (packagesRes?.ok) {
    const data = (await packagesRes.json().catch(() => null)) as {
      packages: BillingPackageView[];
    } | null;
    if (data) {
      packages = data.packages;
    }
  }

  if (billingStatusRes?.ok) {
    const data = (await billingStatusRes
      .json()
      .catch(() => null)) as BillingStatusView | null;
    if (data) {
      initialBillingStatus = data;
    }
  }

  if (paymentsRes?.ok) {
    const data = (await paymentsRes
      .json()
      .catch(() => null)) as BillingPaymentsResponseView | null;
    if (data) {
      initialPayments = data.items ?? [];
    }
  }

  return (
    <PageFrame className="py-10">
      {hasClerk ? (
        <ClerkWalletPackagesClient
          balance={balance}
          packages={packages}
          initialHistory={initialHistory}
          initialNextCursor={initialNextCursor}
          initialBillingStatus={initialBillingStatus}
          initialPayments={initialPayments}
        />
      ) : (
        <WalletPackagesClient
          balance={balance}
          packages={packages}
          initialHistory={initialHistory}
          initialNextCursor={initialNextCursor}
          initialBillingStatus={initialBillingStatus}
          initialPayments={initialPayments}
        />
      )}
    </PageFrame>
  );
}

export default async function WalletPage({ params }: WalletPageProps) {
  const { locale } = await params;

  return (
    <Suspense fallback={null}>
      <AuthenticatedWalletView locale={locale} />
    </Suspense>
  );
}
