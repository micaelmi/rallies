import type { z } from "zod";
import type {
  billingPackagesResponseSchema,
  billingPaymentItemSchema,
  billingPaymentsResponseSchema,
  billingStatusResponseSchema,
  createCheckoutSessionBodySchema,
  createCheckoutSessionResponseSchema,
  createPortalSessionBodySchema,
  createPortalSessionResponseSchema,
  requestRefundBodySchema,
  requestRefundParamsSchema,
  requestRefundResponseSchema,
  stripeWebhookResponseSchema,
  syncCheckoutSessionParamsSchema,
  syncCheckoutSessionResponseSchema
} from "./billing.schemas.js";

export const BILLING_PACKAGE_KINDS = ["ONE_TIME", "SUBSCRIPTION"] as const;

export type BillingPackageKind = (typeof BILLING_PACKAGE_KINDS)[number];

export const BILLING_CURRENCIES = ["BRL", "USD"] as const;

export type BillingCurrency = (typeof BILLING_CURRENCIES)[number];

export const BILLING_LOCALES = ["pt-BR", "en", "auto"] as const;

export type BillingLocale = (typeof BILLING_LOCALES)[number];

export const BILLING_SUBSCRIPTION_STATUSES = [
  "active",
  "trialing",
  "past_due",
  "canceled"
] as const;

export type BillingSubscriptionStatus =
  (typeof BILLING_SUBSCRIPTION_STATUSES)[number];

export const BILLING_PAYMENT_STATUSES = [
  "PENDING",
  "PAID",
  "REFUND_REQUESTED",
  "REFUNDED",
  "FAILED"
] as const;

export type BillingPaymentStatus = (typeof BILLING_PAYMENT_STATUSES)[number];

export type BillingPackage = {
  id: string;
  priceId: string;
  coinsAmount: number;
  kind: BillingPackageKind;
  displayPriceCents: number;
  currency: BillingCurrency;
};

export type CreateCheckoutSessionInput = z.infer<
  typeof createCheckoutSessionBodySchema
>;

export type CreateCheckoutSessionResponse = z.infer<
  typeof createCheckoutSessionResponseSchema
>;

export type SyncCheckoutSessionParams = z.infer<
  typeof syncCheckoutSessionParamsSchema
>;

export type SyncCheckoutSessionResponse = z.infer<
  typeof syncCheckoutSessionResponseSchema
>;

export type BillingPackagesResponse = z.infer<
  typeof billingPackagesResponseSchema
>;

export type BillingStatusResponse = z.infer<typeof billingStatusResponseSchema>;

export type BillingPaymentItem = z.infer<typeof billingPaymentItemSchema>;

export type BillingPaymentsResponse = z.infer<
  typeof billingPaymentsResponseSchema
>;

export type RequestRefundParams = z.infer<typeof requestRefundParamsSchema>;

export type RequestRefundInput = z.infer<typeof requestRefundBodySchema>;

export type RequestRefundResponse = z.infer<typeof requestRefundResponseSchema>;

export type CreatePortalSessionInput = z.infer<
  typeof createPortalSessionBodySchema
>;

export type CreatePortalSessionResponse = z.infer<
  typeof createPortalSessionResponseSchema
>;

export type StripeWebhookResponse = z.infer<
  typeof stripeWebhookResponseSchema
>;

export type StripeWebhookEvent = {
  id: string;
  type: string;
  data: {
    object: Record<string, unknown>;
  };
};

export interface StripeClientAdapter {
  createCustomer(params: {
    email: string;
    name?: string | null;
    userId: string;
  }): Promise<{ id: string }>;
  updateCustomer(params: {
    customerId: string;
    email?: string | null;
    name?: string | null;
    userId: string;
  }): Promise<void>;
  createCheckoutSession(params: {
    userId: string;
    priceId: string;
    mode: "payment" | "subscription";
    coinsAmount: number;
    packageId: string;
    locale: BillingLocale;
    stripeCustomerId?: string | null;
    customerEmail?: string | null;
  }): Promise<{ id: string; client_secret: string | null }>;
  retrieveCheckoutSession(sessionId: string): Promise<Record<string, unknown>>;
  retrieveCharge(chargeId: string): Promise<Record<string, unknown>>;
  createPortalSession(params: {
    customerId: string;
    returnUrl: string;
    locale: BillingLocale;
  }): Promise<{ url: string }>;
  constructWebhookEvent(
    rawBody: string | Buffer,
    signature: string,
    webhookSecret: string
  ): StripeWebhookEvent;
}
