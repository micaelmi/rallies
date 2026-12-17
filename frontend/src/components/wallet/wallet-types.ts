export type WalletLedgerEntryView = {
  id: string;
  walletId: string;
  type: "CREDIT" | "DEBIT";
  amount: number;
  referenceType: string | null;
  referenceId: string | null;
  description: string | null;
  createdAt: string;
};

export type WalletHistoryResponseView = {
  items: WalletLedgerEntryView[];
  nextCursor: string | null;
};

export type WalletTransferResponseView = {
  wallet: {
    userId: string;
    balance: number;
    currency: "COINS";
    updatedAt: string;
  };
  entry: WalletLedgerEntryView;
  recipient: {
    username: string;
    fullName: string | null;
  };
  alreadyProcessed: boolean;
};

export type BillingSubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled"
  | null;

export type BillingStatusView = {
  hasCustomer: boolean;
  hasActiveSubscription: boolean;
  subscriptionStatus: BillingSubscriptionStatus;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  customerEmail: string | null;
  customerName: string | null;
};

export type BillingPaymentStatus =
  | "PENDING"
  | "PAID"
  | "REFUND_REQUESTED"
  | "REFUNDED"
  | "FAILED";

export type BillingPaymentItemView = {
  id: string;
  kind: "ONE_TIME" | "SUBSCRIPTION";
  status: BillingPaymentStatus;
  packageId: string | null;
  coinsAmount: number;
  amountCents: number;
  currency: string;
  receiptUrl: string | null;
  refundRequestedAt: string | null;
  refundReason: string | null;
  refundedAt: string | null;
  canRequestRefund: boolean;
  createdAt: string;
};

export type BillingPaymentsResponseView = {
  items: BillingPaymentItemView[];
};
