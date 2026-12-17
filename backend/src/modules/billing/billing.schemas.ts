import { z } from "zod";
import { errorResponseSchema } from "../../shared/http/error-schemas.js";
import { localeHeaderSchema } from "../../shared/http/locale-header-schema.js";
import {
  BILLING_CURRENCIES,
  BILLING_LOCALES,
  BILLING_PACKAGE_KINDS,
  BILLING_PAYMENT_STATUSES,
  BILLING_SUBSCRIPTION_STATUSES
} from "./billing.types.js";

export const billingAuthenticatedHeadersSchema = localeHeaderSchema.extend({
  authorization: z.string().min(1).optional()
});

export const createCheckoutSessionBodySchema = z
  .object({
    priceId: z.string().trim().min(1).max(191),
    locale: z.enum(BILLING_LOCALES).default("auto")
  })
  .strict();

export const createCheckoutSessionResponseSchema = z.object({
  sessionId: z.string(),
  client_secret: z.string().min(1)
});

export const syncCheckoutSessionParamsSchema = z
  .object({
    sessionId: z.string().trim().min(1).max(191)
  })
  .strict();

export const syncCheckoutSessionResponseSchema = z.object({
  status: z.enum(["credited", "already_processed", "pending"]),
  balance: z.number().int().nonnegative()
});

export const billingPackageSchema = z.object({
  id: z.string(),
  priceId: z.string(),
  coinsAmount: z.number().int().positive(),
  kind: z.enum(BILLING_PACKAGE_KINDS),
  displayPriceCents: z.number().int().positive(),
  currency: z.enum(BILLING_CURRENCIES)
});

export const billingPackagesResponseSchema = z.object({
  packages: z.array(billingPackageSchema)
});

export const billingStatusResponseSchema = z.object({
  hasCustomer: z.boolean(),
  hasActiveSubscription: z.boolean(),
  subscriptionStatus: z.enum(BILLING_SUBSCRIPTION_STATUSES).nullable(),
  currentPeriodEnd: z.iso.datetime().nullable(),
  cancelAtPeriodEnd: z.boolean(),
  customerEmail: z.string().nullable(),
  customerName: z.string().nullable()
});

export const billingPaymentItemSchema = z.object({
  id: z.string(),
  kind: z.enum(BILLING_PACKAGE_KINDS),
  status: z.enum(BILLING_PAYMENT_STATUSES),
  packageId: z.string().nullable(),
  coinsAmount: z.number().int().nonnegative(),
  amountCents: z.number().int().nonnegative(),
  currency: z.string(),
  receiptUrl: z.string().nullable(),
  refundRequestedAt: z.iso.datetime().nullable(),
  refundReason: z.string().nullable(),
  refundedAt: z.iso.datetime().nullable(),
  canRequestRefund: z.boolean(),
  createdAt: z.iso.datetime()
});

export const billingPaymentsResponseSchema = z.object({
  items: z.array(billingPaymentItemSchema)
});

export const requestRefundParamsSchema = z
  .object({
    paymentId: z.string().trim().min(1).max(191)
  })
  .strict();

export const requestRefundBodySchema = z
  .object({
    reason: z.string().trim().max(500).optional()
  })
  .strict();

export const requestRefundResponseSchema = z.object({
  payment: billingPaymentItemSchema
});

export const createPortalSessionBodySchema = z
  .object({
    locale: z.enum(BILLING_LOCALES).default("auto")
  })
  .strict();

export const createPortalSessionResponseSchema = z.object({
  url: z.url()
});

export const stripeWebhookHeadersSchema = z.object({
  "stripe-signature": z.string().min(1).optional()
});

export const stripeWebhookResponseSchema = z.object({
  received: z.literal(true),
  eventType: z.string(),
  action: z.enum([
    "credited",
    "already_processed",
    "ignored",
    "skipped_unpaid",
    "subscription_synced",
    "payment_recorded",
    "refund_recorded"
  ])
});

const protectedBillingRouteBaseSchema = {
  tags: ["billing"],
  headers: billingAuthenticatedHeadersSchema,
  security: [{ bearerAuth: [] }]
};

export const listBillingPackagesRouteSchema = {
  tags: ["billing"],
  headers: localeHeaderSchema,
  summary: "List available credit packages and subscriptions",
  description:
    "Returns the server-configured credit packages and subscription tiers available for purchase.",
  response: {
    200: billingPackagesResponseSchema,
    500: errorResponseSchema
  }
};

export const getBillingStatusRouteSchema = {
  ...protectedBillingRouteBaseSchema,
  summary: "Get authenticated user's billing and subscription status",
  description:
    "Returns Stripe customer linkage, active subscription status, renewal date, cancellation state, and customer identity summary.",
  response: {
    200: billingStatusResponseSchema,
    401: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const listBillingPaymentsRouteSchema = {
  ...protectedBillingRouteBaseSchema,
  summary: "List authenticated user's payments and subscriptions",
  description:
    "Returns unified payment records synced from Stripe checkout and webhooks, including receipt URLs and refund status.",
  response: {
    200: billingPaymentsResponseSchema,
    401: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const requestBillingRefundRouteSchema = {
  ...protectedBillingRouteBaseSchema,
  summary: "Request a refund for an eligible one-time purchase",
  description:
    "Marks an eligible paid one-time coin purchase as refund requested and creates a support ticket for review.",
  params: requestRefundParamsSchema,
  body: requestRefundBodySchema,
  response: {
    200: requestRefundResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    409: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const createCheckoutSessionRouteSchema = {
  ...protectedBillingRouteBaseSchema,
  summary: "Create a Stripe Checkout session",
  description:
    "Creates a server-verified Stripe Checkout session linked to a Stripe Customer for purchasing coins or subscribing.",
  body: createCheckoutSessionBodySchema,
  response: {
    201: createCheckoutSessionResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    409: errorResponseSchema,
    503: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const createPortalSessionRouteSchema = {
  ...protectedBillingRouteBaseSchema,
  summary: "Create a Stripe Customer Portal session",
  description:
    "Creates a localized Stripe Customer Portal URL for managing subscriptions, payment methods, and invoices.",
  body: createPortalSessionBodySchema,
  response: {
    201: createPortalSessionResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    404: errorResponseSchema,
    503: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const syncCheckoutSessionRouteSchema = {
  ...protectedBillingRouteBaseSchema,
  summary: "Sync a completed Stripe Checkout session",
  description:
    "Retrieves a Checkout session directly from Stripe, verifies ownership and payment status, records payment details, and idempotently credits wallet coins if paid.",
  params: syncCheckoutSessionParamsSchema,
  response: {
    200: syncCheckoutSessionResponseSchema,
    400: errorResponseSchema,
    401: errorResponseSchema,
    403: errorResponseSchema,
    404: errorResponseSchema,
    503: errorResponseSchema,
    500: errorResponseSchema
  }
};

export const stripeWebhookRouteSchema = {
  tags: ["webhooks"],
  summary: "Receive Stripe billing webhooks",
  description:
    "Verifies Stripe webhook signatures, grants wallet credits atomically, records payment/refund state, and syncs subscription lifecycle state.",
  headers: stripeWebhookHeadersSchema,
  response: {
    200: stripeWebhookResponseSchema,
    400: errorResponseSchema,
    503: errorResponseSchema,
    500: errorResponseSchema
  }
};
