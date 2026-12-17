import Stripe from "stripe";
import { AppError } from "../../shared/errors/app-error.js";
import type { WalletService } from "../wallet/wallet.service.js";
import type {
  BillingPaymentRecord,
  BillingRepository
} from "./billing.repository.js";
import type {
  BillingLocale,
  BillingPackage,
  BillingPaymentItem,
  BillingStatusResponse,
  BillingSubscriptionStatus,
  CreateCheckoutSessionResponse,
  CreatePortalSessionResponse,
  RequestRefundResponse,
  StripeClientAdapter,
  StripeWebhookEvent,
  StripeWebhookResponse,
  SyncCheckoutSessionResponse
} from "./billing.types.js";

export type BillingConfig = {
  secretKey?: string | undefined;
  webhookSecret?: string | undefined;
  frontendUrl?: string | undefined;
  priceIds?: {
    starter?: string | undefined;
    pro?: string | undefined;
    organizer?: string | undefined;
    clubPass?: string | undefined;
  };
};

export const createStripeClientAdapter = (
  secretKey: string
): StripeClientAdapter => {
  const stripe = new Stripe(secretKey);

  return {
    createCustomer: async (params) => {
      const customer = await stripe.customers.create({
        email: params.email,
        ...(params.name ? { name: params.name } : {}),
        metadata: {
          userId: params.userId
        }
      });
      return { id: customer.id };
    },
    updateCustomer: async (params) => {
      await stripe.customers.update(params.customerId, {
        ...(params.email ? { email: params.email } : {}),
        ...(params.name ? { name: params.name } : {}),
        metadata: {
          userId: params.userId
        }
      });
    },
    createCheckoutSession: async (params) => {
      const customerParams = params.stripeCustomerId
        ? {
            customer: params.stripeCustomerId,
            customer_update: {
              name: "auto" as const,
              address: "auto" as const
            }
          }
        : {
            ...(params.customerEmail
              ? { customer_email: params.customerEmail }
              : {}),
            ...(params.mode === "payment"
              ? { customer_creation: "always" as const }
              : {})
          };

      const session = await stripe.checkout.sessions.create({
        ui_mode: "form",
        mode: params.mode,
        locale: params.locale,
        billing_address_collection: "auto",
        phone_number_collection: {
          enabled: false
        },
        automatic_tax: {
          enabled: false
        },
        ...(params.mode === "subscription"
          ? { payment_method_collection: "always" as const }
          : {}),
        ...customerParams,
        submit_type: "auto",
        integration_identifier: "custom_embedded_web_0002",
        line_items: [
          {
            price: params.priceId,
            quantity: 1
          }
        ],
        client_reference_id: params.userId,
        metadata: {
          userId: params.userId,
          packageId: params.packageId,
          coinsAmount: String(params.coinsAmount)
        },
        ...(params.mode === "payment"
          ? {
              payment_intent_data: {
                metadata: {
                  userId: params.userId,
                  packageId: params.packageId,
                  coinsAmount: String(params.coinsAmount)
                }
              }
            }
          : {
              subscription_data: {
                metadata: {
                  userId: params.userId,
                  packageId: params.packageId,
                  coinsAmount: String(params.coinsAmount)
                }
              }
            })
      });

      return {
        id: session.id,
        client_secret: session.client_secret
      };
    },
    retrieveCheckoutSession: async (sessionId) => {
      const session = await stripe.checkout.sessions.retrieve(sessionId, {
        expand: ["invoice", "subscription", "payment_intent.latest_charge"]
      });
      return session as unknown as Record<string, unknown>;
    },
    retrieveCharge: async (chargeId) => {
      const charge = await stripe.charges.retrieve(chargeId);
      return charge as unknown as Record<string, unknown>;
    },
    createPortalSession: async (params) => {
      const session = await stripe.billingPortal.sessions.create({
        customer: params.customerId,
        return_url: params.returnUrl,
        locale: params.locale
      });
      return { url: session.url };
    },
    constructWebhookEvent: (rawBody, signature, webhookSecret) => {
      const event = stripe.webhooks.constructEvent(
        rawBody,
        signature,
        webhookSecret
      );

      return {
        id: event.id,
        type: event.type,
        data: {
          object: event.data.object as unknown as Record<string, unknown>
        }
      };
    }
  };
};

const buildCatalog = (config: BillingConfig): BillingPackage[] => {
  const catalog: BillingPackage[] = [];

  if (config.priceIds?.starter) {
    catalog.push({
      id: "starter_pack",
      priceId: config.priceIds.starter,
      coinsAmount: 100,
      kind: "ONE_TIME",
      displayPriceCents: 1500,
      currency: "BRL"
    });
  }

  if (config.priceIds?.pro) {
    catalog.push({
      id: "pro_pack",
      priceId: config.priceIds.pro,
      coinsAmount: 350,
      kind: "ONE_TIME",
      displayPriceCents: 4200,
      currency: "BRL"
    });
  }

  if (config.priceIds?.organizer) {
    catalog.push({
      id: "organizer_pack",
      priceId: config.priceIds.organizer,
      coinsAmount: 800,
      kind: "ONE_TIME",
      displayPriceCents: 8000,
      currency: "BRL"
    });
  }

  if (config.priceIds?.clubPass) {
    catalog.push({
      id: "club_pass_monthly",
      priceId: config.priceIds.clubPass,
      coinsAmount: 500,
      kind: "SUBSCRIPTION",
      displayPriceCents: 4500,
      currency: "BRL"
    });
  }

  return catalog;
};

const readString = (
  record: Record<string, unknown> | undefined,
  key: string
): string | null => {
  if (!record) return null;
  const value = record[key];
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
};

const readNumber = (
  record: Record<string, unknown> | undefined,
  key: string
): number | null => {
  if (!record) return null;
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
};

const readExpandableId = (
  record: Record<string, unknown> | undefined,
  key: string
): string | null => {
  if (!record) return null;
  const direct = readString(record, key);
  if (direct) return direct;
  const nested = record[key];
  if (typeof nested === "object" && nested !== null) {
    return readString(nested as Record<string, unknown>, "id");
  }
  return null;
};

const readObject = (
  record: Record<string, unknown> | undefined,
  key: string
): Record<string, unknown> | undefined => {
  if (!record) return undefined;
  const value = record[key];
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : undefined;
};

const readMetadata = (
  obj: Record<string, unknown>
): Record<string, unknown> | undefined => {
  const meta = obj.metadata;
  if (typeof meta === "object" && meta !== null) {
    return meta as Record<string, unknown>;
  }
  return undefined;
};

const normalizeSubscriptionStatus = (
  raw: string | null | undefined
): BillingSubscriptionStatus | null => {
  switch (raw) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
      return "past_due";
    case "canceled":
    case "unpaid":
    case "incomplete_expired":
      return "canceled";
    default:
      return null;
  }
};

const isActiveSubscriptionStatus = (
  status: BillingSubscriptionStatus | null
): boolean => status === "active" || status === "trialing";

const extractFirstSubscriptionItem = (
  sub: Record<string, unknown>
): Record<string, unknown> | undefined => {
  const items = sub.items;
  if (typeof items !== "object" || items === null) return undefined;
  const data = (items as Record<string, unknown>).data;
  if (!Array.isArray(data) || data.length === 0) return undefined;
  const first = data[0];
  return typeof first === "object" && first !== null
    ? (first as Record<string, unknown>)
    : undefined;
};

const extractSubscriptionPeriodEnd = (
  sub: Record<string, unknown>
): Date | null => {
  const topLevel = readNumber(sub, "current_period_end");
  const itemLevel = readNumber(
    extractFirstSubscriptionItem(sub),
    "current_period_end"
  );
  const unixSeconds = topLevel ?? itemLevel;
  if (unixSeconds === null || unixSeconds <= 0) {
    return null;
  }
  return new Date(unixSeconds * 1000);
};

const extractSubscriptionPriceId = (
  sub: Record<string, unknown>
): string | null => {
  const firstItem = extractFirstSubscriptionItem(sub);
  const price = firstItem?.price;
  if (typeof price === "string" && price.trim().length > 0) {
    return price.trim();
  }
  if (typeof price === "object" && price !== null) {
    return readString(price as Record<string, unknown>, "id");
  }
  return null;
};

const toPaymentItem = (record: BillingPaymentRecord): BillingPaymentItem => ({
  id: record.id,
  kind: record.kind,
  status: record.status,
  packageId: record.packageId,
  coinsAmount: record.coinsAmount,
  amountCents: record.amountCents,
  currency: record.currency.toUpperCase(),
  receiptUrl: record.receiptUrl,
  refundRequestedAt: record.refundRequestedAt
    ? record.refundRequestedAt.toISOString()
    : null,
  refundReason: record.refundReason,
  refundedAt: record.refundedAt ? record.refundedAt.toISOString() : null,
  canRequestRefund: record.kind === "ONE_TIME" && record.status === "PAID",
  createdAt: record.createdAt.toISOString()
});

export class BillingService {
  private readonly catalog: BillingPackage[];
  private readonly stripeAdapter: StripeClientAdapter | null;

  public constructor(
    private readonly walletService: WalletService,
    private readonly config: BillingConfig,
    private readonly billingRepository?: BillingRepository,
    stripeAdapter?: StripeClientAdapter
  ) {
    this.catalog = buildCatalog(config);
    this.stripeAdapter =
      stripeAdapter ??
      (config.secretKey ? createStripeClientAdapter(config.secretKey) : null);
  }

  public listPackages(): BillingPackage[] {
    return this.catalog;
  }

  public async getBillingStatus(userId: string): Promise<BillingStatusResponse> {
    const [account, identity] = await Promise.all([
      this.billingRepository
        ? this.billingRepository.findByUserId(userId)
        : Promise.resolve(null),
      this.billingRepository
        ? this.billingRepository.findUserIdentity(userId)
        : Promise.resolve(null)
    ]);

    const subscriptionStatus = normalizeSubscriptionStatus(
      account?.subscriptionStatus ?? null
    );

    return {
      hasCustomer: Boolean(account?.stripeCustomerId),
      hasActiveSubscription: isActiveSubscriptionStatus(subscriptionStatus),
      subscriptionStatus,
      currentPeriodEnd: account?.currentPeriodEnd
        ? account.currentPeriodEnd.toISOString()
        : null,
      cancelAtPeriodEnd: Boolean(account?.cancelAtPeriodEnd),
      customerEmail: identity?.email ?? null,
      customerName: identity?.name ?? null
    };
  }

  public async listPayments(userId: string): Promise<BillingPaymentItem[]> {
    if (!this.billingRepository) {
      return [];
    }

    const records = await this.billingRepository.listPaymentsByUserId(userId);
    return records.map(toPaymentItem);
  }

  public async requestRefund(
    userId: string,
    paymentId: string,
    reason?: string
  ): Promise<RequestRefundResponse> {
    if (!this.billingRepository) {
      throw new AppError({
        code: "BILLING_PAYMENT_NOT_FOUND",
        messageKey: "errors.billing.payment_not_found",
        statusCode: 404
      });
    }

    const payment = await this.billingRepository.findPaymentById(paymentId);
    if (!payment) {
      throw new AppError({
        code: "BILLING_PAYMENT_NOT_FOUND",
        messageKey: "errors.billing.payment_not_found",
        statusCode: 404
      });
    }

    if (payment.userId !== userId) {
      throw new AppError({
        code: "FORBIDDEN",
        messageKey: "errors.auth.forbidden",
        statusCode: 403
      });
    }

    if (payment.kind !== "ONE_TIME") {
      throw new AppError({
        code: "REFUND_NOT_ELIGIBLE",
        messageKey: "errors.billing.refund_not_eligible",
        statusCode: 400
      });
    }

    if (
      payment.status === "REFUND_REQUESTED" ||
      payment.status === "REFUNDED"
    ) {
      throw new AppError({
        code: "REFUND_ALREADY_REQUESTED",
        messageKey: "errors.billing.refund_already_requested",
        statusCode: 409
      });
    }

    if (payment.status !== "PAID") {
      throw new AppError({
        code: "REFUND_NOT_ELIGIBLE",
        messageKey: "errors.billing.refund_not_eligible",
        statusCode: 400
      });
    }

    const trimmedReason = reason?.trim() || null;
    const updated = await this.billingRepository.markPaymentRefundRequested(
      payment.id,
      trimmedReason,
      new Date()
    );

    const amountFormatted = (payment.amountCents / 100).toFixed(2);
    const descriptionLines = [
      `Payment ID: ${payment.id}`,
      `Package: ${payment.packageId ?? "one_time"} (${payment.coinsAmount} coins)`,
      `Amount: ${amountFormatted} ${payment.currency.toUpperCase()}`,
      payment.stripePaymentIntentId
        ? `Stripe PaymentIntent: ${payment.stripePaymentIntentId}`
        : null,
      payment.stripeCheckoutSessionId
        ? `Stripe Session: ${payment.stripeCheckoutSessionId}`
        : null,
      trimmedReason ? `Reason: ${trimmedReason}` : null
    ].filter((line): line is string => Boolean(line));

    await this.billingRepository
      .createRefundSupportTicket({
        userId,
        title: `Refund request: ${payment.packageId ?? payment.id}`,
        description: descriptionLines.join("\n")
      })
      .catch(() => {
        // Non-fatal: payment status REFUND_REQUESTED is already persisted
      });

    return {
      payment: toPaymentItem(updated)
    };
  }

  private async ensureStripeCustomer(userId: string): Promise<{
    stripeCustomerId: string | null;
    customerEmail: string | null;
  }> {
    if (!this.billingRepository) {
      return { stripeCustomerId: null, customerEmail: null };
    }

    const [existingAccount, identity] = await Promise.all([
      this.billingRepository.findByUserId(userId),
      this.billingRepository.findUserIdentity(userId)
    ]);

    if (existingAccount?.stripeCustomerId) {
      if (identity && this.stripeAdapter) {
        await this.stripeAdapter
          .updateCustomer({
            customerId: existingAccount.stripeCustomerId,
            email: identity.email,
            name: identity.name,
            userId
          })
          .catch(() => {
            // Non-fatal customer metadata sync
          });
      }

      return {
        stripeCustomerId: existingAccount.stripeCustomerId,
        customerEmail: identity?.email ?? null
      };
    }

    if (identity?.email && this.stripeAdapter) {
      const created = await this.stripeAdapter.createCustomer({
        email: identity.email,
        name: identity.name,
        userId
      });
      await this.billingRepository.upsertCustomer(userId, created.id);
      return {
        stripeCustomerId: created.id,
        customerEmail: identity.email
      };
    }

    return {
      stripeCustomerId: null,
      customerEmail: identity?.email ?? null
    };
  }

  public async createCheckoutSession(
    userId: string,
    priceId: string,
    locale: BillingLocale = "auto"
  ): Promise<CreateCheckoutSessionResponse> {
    if (!this.stripeAdapter) {
      throw new AppError({
        code: "BILLING_NOT_CONFIGURED",
        messageKey: "errors.billing.not_configured",
        statusCode: 503
      });
    }

    const pkg = this.catalog.find((entry) => entry.priceId === priceId);

    if (!pkg) {
      throw new AppError({
        code: "INVALID_BILLING_PRICE",
        messageKey: "errors.billing.invalid_price",
        statusCode: 400,
        details: { priceId }
      });
    }

    const existingAccount = this.billingRepository
      ? await this.billingRepository.findByUserId(userId)
      : null;

    const currentSubStatus = normalizeSubscriptionStatus(
      existingAccount?.subscriptionStatus ?? null
    );

    if (
      pkg.kind === "SUBSCRIPTION" &&
      isActiveSubscriptionStatus(currentSubStatus)
    ) {
      throw new AppError({
        code: "SUBSCRIPTION_ALREADY_ACTIVE",
        messageKey: "errors.billing.subscription_already_active",
        statusCode: 409
      });
    }

    const { stripeCustomerId, customerEmail } =
      await this.ensureStripeCustomer(userId);

    const session = await this.stripeAdapter.createCheckoutSession({
      userId,
      priceId: pkg.priceId,
      mode: pkg.kind === "SUBSCRIPTION" ? "subscription" : "payment",
      coinsAmount: pkg.coinsAmount,
      packageId: pkg.id,
      locale,
      stripeCustomerId,
      customerEmail
    });

    if (!session.client_secret) {
      throw new AppError({
        code: "BILLING_SESSION_FAILED",
        messageKey: "errors.billing.checkout_session_failed",
        statusCode: 500
      });
    }

    return {
      sessionId: session.id,
      client_secret: session.client_secret
    };
  }

  public async createPortalSession(
    userId: string,
    locale: BillingLocale = "auto"
  ): Promise<CreatePortalSessionResponse> {
    if (!this.stripeAdapter) {
      throw new AppError({
        code: "BILLING_NOT_CONFIGURED",
        messageKey: "errors.billing.not_configured",
        statusCode: 503
      });
    }

    const account = this.billingRepository
      ? await this.billingRepository.findByUserId(userId)
      : null;

    if (!account?.stripeCustomerId) {
      throw new AppError({
        code: "BILLING_CUSTOMER_NOT_FOUND",
        messageKey: "errors.billing.customer_not_found",
        statusCode: 404
      });
    }

    const baseUrl = (this.config.frontendUrl ?? "http://localhost:3000").replace(
      /\/+$/,
      ""
    );
    const routeLocale = locale === "pt-BR" ? "pt-BR" : "en";
    const returnUrl = `${baseUrl}/${routeLocale}/wallet`;

    return this.stripeAdapter.createPortalSession({
      customerId: account.stripeCustomerId,
      returnUrl,
      locale
    });
  }

  private resolveCatalogPackageById(
    packageId: string | null
  ): BillingPackage | undefined {
    if (!packageId) return undefined;
    return this.catalog.find((entry) => entry.id === packageId);
  }

  private extractCheckoutChargeFields(session: Record<string, unknown>): {
    paymentIntentId: string | null;
    chargeId: string | null;
    receiptUrl: string | null;
  } {
    const paymentIntentObj = readObject(session, "payment_intent");
    const paymentIntentId = readExpandableId(session, "payment_intent");
    const latestChargeObj = readObject(paymentIntentObj, "latest_charge");
    const chargeId = readExpandableId(paymentIntentObj, "latest_charge");
    const receiptUrl = readString(latestChargeObj, "receipt_url");
    return { paymentIntentId, chargeId, receiptUrl };
  }

  public async syncCheckoutSession(
    userId: string,
    sessionId: string
  ): Promise<SyncCheckoutSessionResponse> {
    if (!this.stripeAdapter) {
      throw new AppError({
        code: "BILLING_NOT_CONFIGURED",
        messageKey: "errors.billing.not_configured",
        statusCode: 503
      });
    }

    let session: Record<string, unknown>;

    try {
      session = await this.stripeAdapter.retrieveCheckoutSession(sessionId);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        (("statusCode" in error && error.statusCode === 404) ||
          ("code" in error && error.code === "resource_missing"))
      ) {
        throw new AppError({
          code: "CHECKOUT_SESSION_NOT_FOUND",
          messageKey: "errors.billing.checkout_session_not_found",
          statusCode: 404
        });
      }

      throw error;
    }

    const metadata = readMetadata(session);
    const sessionUserId =
      readString(metadata, "userId") ??
      readString(session, "client_reference_id");

    if (!sessionUserId || sessionUserId !== userId) {
      throw new AppError({
        code: "FORBIDDEN",
        messageKey: "errors.auth.forbidden",
        statusCode: 403
      });
    }

    const status = readString(session, "status");
    const mode = readString(session, "mode");
    const paymentStatus = readString(session, "payment_status");
    const packageId = readString(metadata, "packageId");
    const matchedPkg = this.resolveCatalogPackageById(packageId);
    const coinsRaw = readString(metadata, "coinsAmount");
    const coinsAmount = coinsRaw ? Number(coinsRaw) : NaN;
    const customerId = readExpandableId(session, "customer");

    if (status !== "complete") {
      const currentWallet = await this.walletService.getBalance(userId);
      return {
        status: "pending",
        balance: currentWallet.balance
      };
    }

    if (customerId && this.billingRepository) {
      await this.billingRepository.upsertCustomer(userId, customerId);
    }

    if (mode === "payment") {
      const { paymentIntentId, chargeId, receiptUrl } =
        this.extractCheckoutChargeFields(session);
      const amountCents =
        readNumber(session, "amount_total") ??
        matchedPkg?.displayPriceCents ??
        0;
      const currency = (
        readString(session, "currency") ??
        matchedPkg?.currency ??
        "brl"
      ).toLowerCase();

      if (paymentStatus !== "paid") {
        if (this.billingRepository && amountCents > 0) {
          await this.billingRepository.upsertPayment({
            userId,
            kind: "ONE_TIME",
            status: "PENDING",
            packageId,
            coinsAmount: Number.isInteger(coinsAmount) ? coinsAmount : 0,
            amountCents,
            currency,
            stripeCheckoutSessionId: sessionId,
            stripePaymentIntentId: paymentIntentId,
            stripeChargeId: chargeId,
            receiptUrl
          });
        }

        const currentWallet = await this.walletService.getBalance(userId);
        return {
          status: "pending",
          balance: currentWallet.balance
        };
      }

      if (!Number.isInteger(coinsAmount) || coinsAmount <= 0) {
        throw new AppError({
          code: "WEBHOOK_INVALID_PAYLOAD",
          messageKey: "errors.webhooks.invalid_payload",
          statusCode: 400
        });
      }

      const result = await this.walletService.grantCredits(
        userId,
        coinsAmount,
        "STRIPE_PURCHASE",
        sessionId,
        `Stripe checkout ${sessionId}`
      );

      if (this.billingRepository) {
        await this.billingRepository.upsertPayment({
          userId,
          kind: "ONE_TIME",
          status: "PAID",
          packageId,
          coinsAmount,
          amountCents,
          currency,
          stripeCheckoutSessionId: sessionId,
          stripePaymentIntentId: paymentIntentId,
          stripeChargeId: chargeId,
          receiptUrl
        });
      }

      return {
        status: result.alreadyProcessed ? "already_processed" : "credited",
        balance: result.wallet.balance
      };
    }

    if (mode === "subscription") {
      if (
        this.billingRepository &&
        typeof session.subscription === "object" &&
        session.subscription !== null
      ) {
        await this.syncSubscriptionObject(
          userId,
          customerId,
          session.subscription as Record<string, unknown>
        );
      }

      const invoice = readObject(session, "invoice");
      const invoiceId = readString(invoice, "id");
      const invoiceStatus = readString(invoice, "status");

      if (invoiceId && invoiceStatus === "paid") {
        if (!Number.isInteger(coinsAmount) || coinsAmount <= 0) {
          throw new AppError({
            code: "WEBHOOK_INVALID_PAYLOAD",
            messageKey: "errors.webhooks.invalid_payload",
            statusCode: 400
          });
        }

        const result = await this.walletService.grantCredits(
          userId,
          coinsAmount,
          "STRIPE_SUBSCRIPTION",
          invoiceId,
          `Stripe subscription invoice ${invoiceId}`
        );

        if (this.billingRepository) {
          const amountCents =
            readNumber(invoice, "amount_paid") ??
            readNumber(session, "amount_total") ??
            matchedPkg?.displayPriceCents ??
            0;
          const currency = (
            readString(invoice, "currency") ??
            readString(session, "currency") ??
            matchedPkg?.currency ??
            "brl"
          ).toLowerCase();
          const receiptUrl =
            readString(invoice, "hosted_invoice_url") ??
            readString(invoice, "invoice_pdf");

          await this.billingRepository.upsertPayment({
            userId,
            kind: "SUBSCRIPTION",
            status: "PAID",
            packageId: packageId ?? "club_pass_monthly",
            coinsAmount,
            amountCents,
            currency,
            stripeCheckoutSessionId: sessionId,
            stripeInvoiceId: invoiceId,
            receiptUrl
          });
        }

        return {
          status: result.alreadyProcessed ? "already_processed" : "credited",
          balance: result.wallet.balance
        };
      }

      const currentWallet = await this.walletService.getBalance(userId);
      return {
        status: "pending",
        balance: currentWallet.balance
      };
    }

    const currentWallet = await this.walletService.getBalance(userId);
    return {
      status: "pending",
      balance: currentWallet.balance
    };
  }

  public async verifyAndProcessWebhook(
    rawBody: string | Buffer | undefined,
    signature: string | undefined
  ): Promise<StripeWebhookResponse> {
    if (!this.stripeAdapter || !this.config.webhookSecret) {
      throw new AppError({
        code: "WEBHOOK_NOT_CONFIGURED",
        messageKey: "errors.webhooks.stripe_not_configured",
        statusCode: 503
      });
    }

    if (!rawBody || !signature) {
      throw new AppError({
        code: "WEBHOOK_VERIFICATION_FAILED",
        messageKey: "errors.webhooks.signature_verification_failed",
        statusCode: 400
      });
    }

    let event: StripeWebhookEvent;

    try {
      event = this.stripeAdapter.constructWebhookEvent(
        rawBody,
        signature,
        this.config.webhookSecret
      );
    } catch {
      throw new AppError({
        code: "WEBHOOK_VERIFICATION_FAILED",
        messageKey: "errors.webhooks.signature_verification_failed",
        statusCode: 400
      });
    }

    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      return this.handleCheckoutSessionCompleted(event.data.object, event.type);
    }

    if (event.type === "payment_intent.succeeded") {
      return this.handlePaymentIntentSucceeded(event.data.object);
    }

    if (event.type === "charge.refunded") {
      return this.handleChargeRefunded(event.data.object);
    }

    if (event.type === "invoice.paid") {
      return this.handleInvoicePaid(event.data.object);
    }

    if (
      event.type === "customer.subscription.created" ||
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      return this.handleSubscriptionEvent(event.type, event.data.object);
    }

    return {
      received: true,
      eventType: event.type,
      action: "ignored"
    };
  }

  private async syncSubscriptionObject(
    userId: string,
    stripeCustomerId: string | null,
    sub: Record<string, unknown>,
    forceCanceledStatus = false
  ): Promise<void> {
    if (!this.billingRepository) {
      return;
    }

    const stripeSubscriptionId = readString(sub, "id");
    const rawStatus = readString(sub, "status");
    const subscriptionStatus = forceCanceledStatus
      ? (rawStatus ?? "canceled")
      : rawStatus;

    await this.billingRepository.upsertSubscriptionState({
      userId,
      stripeCustomerId,
      stripeSubscriptionId,
      subscriptionStatus,
      subscriptionPriceId: extractSubscriptionPriceId(sub),
      currentPeriodEnd: extractSubscriptionPeriodEnd(sub),
      cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end)
    });
  }

  private async handleSubscriptionEvent(
    eventType: string,
    sub: Record<string, unknown>
  ): Promise<StripeWebhookResponse> {
    if (!this.billingRepository) {
      return {
        received: true,
        eventType,
        action: "ignored"
      };
    }

    const stripeSubscriptionId = readString(sub, "id");
    const stripeCustomerId = readExpandableId(sub, "customer");
    const metadataUserId = readString(readMetadata(sub), "userId");

    let resolvedUserId: string | null = null;
    if (stripeSubscriptionId) {
      const bySub =
        await this.billingRepository.findByStripeSubscriptionId(
          stripeSubscriptionId
        );
      resolvedUserId = bySub?.userId ?? null;
    }
    if (!resolvedUserId && stripeCustomerId) {
      const byCustomer =
        await this.billingRepository.findByStripeCustomerId(stripeCustomerId);
      resolvedUserId = byCustomer?.userId ?? null;
    }
    if (!resolvedUserId) {
      resolvedUserId = metadataUserId;
    }

    if (!resolvedUserId) {
      return {
        received: true,
        eventType,
        action: "ignored"
      };
    }

    await this.syncSubscriptionObject(
      resolvedUserId,
      stripeCustomerId,
      sub,
      eventType === "customer.subscription.deleted"
    );

    return {
      received: true,
      eventType,
      action: "subscription_synced"
    };
  }

  private async handleCheckoutSessionCompleted(
    session: Record<string, unknown>,
    eventType: string
  ): Promise<StripeWebhookResponse> {
    const paymentStatus = readString(session, "payment_status");
    const mode = readString(session, "mode");
    const metadata = readMetadata(session);
    const userId =
      readString(metadata, "userId") ?? readString(session, "client_reference_id");
    const customerId = readExpandableId(session, "customer");

    if (userId && customerId && this.billingRepository) {
      await this.billingRepository.upsertCustomer(userId, customerId);
    }

    // Subscriptions are credited via invoice.paid so recurring renewals and initial invoices use one path.
    if (mode === "subscription") {
      return {
        received: true,
        eventType,
        action: "ignored"
      };
    }

    const sessionId = readString(session, "id");
    const packageId = readString(metadata, "packageId");
    const matchedPkg = this.resolveCatalogPackageById(packageId);
    const coinsRaw = readString(metadata, "coinsAmount");
    const coinsAmount = coinsRaw ? Number(coinsRaw) : NaN;
    const { paymentIntentId, chargeId, receiptUrl } =
      this.extractCheckoutChargeFields(session);
    const amountCents =
      readNumber(session, "amount_total") ?? matchedPkg?.displayPriceCents ?? 0;
    const currency = (
      readString(session, "currency") ??
      matchedPkg?.currency ??
      "brl"
    ).toLowerCase();

    if (paymentStatus && paymentStatus !== "paid") {
      if (this.billingRepository && userId && sessionId && amountCents > 0) {
        await this.billingRepository.upsertPayment({
          userId,
          kind: "ONE_TIME",
          status: "PENDING",
          packageId,
          coinsAmount: Number.isInteger(coinsAmount) ? coinsAmount : 0,
          amountCents,
          currency,
          stripeCheckoutSessionId: sessionId,
          stripePaymentIntentId: paymentIntentId,
          stripeChargeId: chargeId,
          receiptUrl
        });
      }

      return {
        received: true,
        eventType,
        action: "skipped_unpaid"
      };
    }

    if (!sessionId || !userId || !Number.isInteger(coinsAmount) || coinsAmount <= 0) {
      throw new AppError({
        code: "WEBHOOK_INVALID_PAYLOAD",
        messageKey: "errors.webhooks.invalid_payload",
        statusCode: 400
      });
    }

    const result = await this.walletService.grantCredits(
      userId,
      coinsAmount,
      "STRIPE_PURCHASE",
      sessionId,
      `Stripe checkout ${sessionId}`
    );

    if (this.billingRepository) {
      await this.billingRepository.upsertPayment({
        userId,
        kind: "ONE_TIME",
        status: "PAID",
        packageId,
        coinsAmount,
        amountCents,
        currency,
        stripeCheckoutSessionId: sessionId,
        stripePaymentIntentId: paymentIntentId,
        stripeChargeId: chargeId,
        receiptUrl
      });
    }

    return {
      received: true,
      eventType,
      action: result.alreadyProcessed ? "already_processed" : "credited"
    };
  }

  private async handlePaymentIntentSucceeded(
    pi: Record<string, unknown>
  ): Promise<StripeWebhookResponse> {
    if (!this.billingRepository) {
      return {
        received: true,
        eventType: "payment_intent.succeeded",
        action: "ignored"
      };
    }

    const paymentIntentId = readString(pi, "id");
    if (!paymentIntentId) {
      return {
        received: true,
        eventType: "payment_intent.succeeded",
        action: "ignored"
      };
    }

    // Invoice-backed PaymentIntents belong to subscriptions handled by invoice.paid
    if (readExpandableId(pi, "invoice")) {
      return {
        received: true,
        eventType: "payment_intent.succeeded",
        action: "ignored"
      };
    }

    const customerId = readExpandableId(pi, "customer");
    const metadata = readMetadata(pi);
    const chargeId = readExpandableId(pi, "latest_charge");
    const latestChargeObj = readObject(pi, "latest_charge");
    let receiptUrl = readString(latestChargeObj, "receipt_url");

    if (!receiptUrl && chargeId && this.stripeAdapter) {
      const retrievedCharge = await this.stripeAdapter
        .retrieveCharge(chargeId)
        .catch(() => null);
      if (retrievedCharge) {
        receiptUrl = readString(retrievedCharge, "receipt_url");
      }
    }

    const existingPayment = await this.billingRepository.findPaymentByStripeIds({
      paymentIntentId,
      chargeId
    });

    let userId = existingPayment?.userId ?? readString(metadata, "userId");
    if (!userId && customerId) {
      const account =
        await this.billingRepository.findByStripeCustomerId(customerId);
      userId = account?.userId ?? null;
    }

    if (!userId) {
      return {
        received: true,
        eventType: "payment_intent.succeeded",
        action: "ignored"
      };
    }

    const packageId =
      existingPayment?.packageId ?? readString(metadata, "packageId");
    const matchedPkg = this.resolveCatalogPackageById(packageId);
    const coinsRaw = readString(metadata, "coinsAmount");
    const parsedCoins = coinsRaw ? Number(coinsRaw) : NaN;
    const coinsAmount =
      existingPayment && existingPayment.coinsAmount > 0
        ? existingPayment.coinsAmount
        : Number.isInteger(parsedCoins) && parsedCoins > 0
          ? parsedCoins
          : (matchedPkg?.coinsAmount ?? 0);

    const amountCents =
      readNumber(pi, "amount_received") ??
      readNumber(pi, "amount") ??
      existingPayment?.amountCents ??
      matchedPkg?.displayPriceCents ??
      0;
    const currency = (
      readString(pi, "currency") ??
      existingPayment?.currency ??
      matchedPkg?.currency ??
      "brl"
    ).toLowerCase();

    await this.billingRepository.upsertPayment({
      userId,
      kind: existingPayment?.kind ?? "ONE_TIME",
      status: "PAID",
      packageId,
      coinsAmount,
      amountCents,
      currency,
      stripePaymentIntentId: paymentIntentId,
      stripeChargeId: chargeId,
      receiptUrl
    });

    return {
      received: true,
      eventType: "payment_intent.succeeded",
      action: "payment_recorded"
    };
  }

  private async handleChargeRefunded(
    charge: Record<string, unknown>
  ): Promise<StripeWebhookResponse> {
    if (!this.billingRepository) {
      return {
        received: true,
        eventType: "charge.refunded",
        action: "ignored"
      };
    }

    const chargeId = readString(charge, "id");
    const paymentIntentId = readExpandableId(charge, "payment_intent");
    const invoiceId = readExpandableId(charge, "invoice");
    const receiptUrl = readString(charge, "receipt_url");

    const existingPayment = await this.billingRepository.findPaymentByStripeIds({
      chargeId,
      paymentIntentId,
      invoiceId
    });

    if (!existingPayment) {
      return {
        received: true,
        eventType: "charge.refunded",
        action: "ignored"
      };
    }

    await this.billingRepository.markPaymentRefunded(
      existingPayment.id,
      new Date(),
      chargeId,
      receiptUrl
    );

    return {
      received: true,
      eventType: "charge.refunded",
      action: "refund_recorded"
    };
  }

  private async handleInvoicePaid(
    invoice: Record<string, unknown>
  ): Promise<StripeWebhookResponse> {
    const invoiceId = readString(invoice, "id");
    const customerId = readExpandableId(invoice, "customer");
    const subscriptionDetails = readObject(invoice, "subscription_details");
    const parent = readObject(invoice, "parent");
    const parentSubDetails = readObject(parent, "subscription_details");

    const metadata =
      readMetadata(invoice) ??
      readMetadata(subscriptionDetails ?? {}) ??
      readMetadata(parentSubDetails ?? {});

    let userId = readString(metadata, "userId");
    if (!userId && customerId && this.billingRepository) {
      const account =
        await this.billingRepository.findByStripeCustomerId(customerId);
      userId = account?.userId ?? null;
    }

    if (userId && customerId && this.billingRepository) {
      await this.billingRepository.upsertCustomer(userId, customerId);
    }

    const coinsRaw = readString(metadata, "coinsAmount");
    const coinsAmount = coinsRaw ? Number(coinsRaw) : NaN;

    if (!invoiceId || !userId || !Number.isInteger(coinsAmount) || coinsAmount <= 0) {
      return {
        received: true,
        eventType: "invoice.paid",
        action: "ignored"
      };
    }

    const result = await this.walletService.grantCredits(
      userId,
      coinsAmount,
      "STRIPE_SUBSCRIPTION",
      invoiceId,
      `Stripe subscription invoice ${invoiceId}`
    );

    if (this.billingRepository) {
      const packageId = readString(metadata, "packageId") ?? "club_pass_monthly";
      const matchedPkg = this.resolveCatalogPackageById(packageId);
      const amountCents =
        readNumber(invoice, "amount_paid") ?? matchedPkg?.displayPriceCents ?? 0;
      const currency = (
        readString(invoice, "currency") ??
        matchedPkg?.currency ??
        "brl"
      ).toLowerCase();
      const receiptUrl =
        readString(invoice, "hosted_invoice_url") ??
        readString(invoice, "invoice_pdf");

      await this.billingRepository.upsertPayment({
        userId,
        kind: "SUBSCRIPTION",
        status: "PAID",
        packageId,
        coinsAmount,
        amountCents,
        currency,
        stripeInvoiceId: invoiceId,
        stripePaymentIntentId: readExpandableId(invoice, "payment_intent"),
        stripeChargeId: readExpandableId(invoice, "charge"),
        receiptUrl
      });
    }

    return {
      received: true,
      eventType: "invoice.paid",
      action: result.alreadyProcessed ? "already_processed" : "credited"
    };
  }
}
