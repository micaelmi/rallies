import { describe, expect, it, vi } from "vitest";
import { AppError } from "../../shared/errors/app-error.js";
import type { WalletService } from "../wallet/wallet.service.js";
import type {
  BillingAccountRecord,
  BillingPaymentRecord,
  BillingPaymentStatusValue,
  BillingRepository
} from "./billing.repository.js";
import { BillingService } from "./billing.service.js";
import type { StripeClientAdapter } from "./billing.types.js";

const createMockWalletService = () =>
  ({
    grantCredits: vi.fn(),
    getBalance: vi.fn()
  }) as unknown as WalletService & {
    grantCredits: ReturnType<typeof vi.fn>;
    getBalance: ReturnType<typeof vi.fn>;
  };

const createMockBillingRepository = (
  initialRecords: Partial<BillingAccountRecord>[] = [],
  identities: Record<
    string,
    { id: string; email: string; name: string | null }
  > = {
    user_1: {
      id: "user_1",
      email: "hugo@example.com",
      name: "Hugo Calderano"
    }
  }
) => {
  const byUserId = new Map<string, BillingAccountRecord>();
  const payments: BillingPaymentRecord[] = [];
  const supportTickets: Array<{
    userId: string;
    title: string;
    description: string;
  }> = [];
  let seq = 0;
  let paySeq = 0;

  for (const partial of initialRecords) {
    if (!partial.userId) continue;
    seq += 1;
    const now = new Date();
    byUserId.set(partial.userId, {
      id: partial.id ?? `ba_${seq}`,
      userId: partial.userId,
      stripeCustomerId: partial.stripeCustomerId ?? null,
      stripeSubscriptionId: partial.stripeSubscriptionId ?? null,
      subscriptionStatus: partial.subscriptionStatus ?? null,
      subscriptionPriceId: partial.subscriptionPriceId ?? null,
      currentPeriodEnd: partial.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: partial.cancelAtPeriodEnd ?? false,
      createdAt: partial.createdAt ?? now,
      updatedAt: partial.updatedAt ?? now
    });
  }

  const resolveNextStatus = (
    existing: BillingPaymentStatusValue,
    next: BillingPaymentStatusValue
  ): BillingPaymentStatusValue => {
    if (existing === "REFUNDED") return "REFUNDED";
    if (existing === "REFUND_REQUESTED" && next !== "REFUNDED") {
      return "REFUND_REQUESTED";
    }
    if (existing === "PAID" && next === "PENDING") return "PAID";
    return next;
  };

  const repo: BillingRepository & {
    getPayments: () => BillingPaymentRecord[];
    getSupportTickets: () => typeof supportTickets;
  } = {
    findByUserId: vi.fn(async (userId) => byUserId.get(userId) ?? null),
    findByStripeCustomerId: vi.fn(async (customerId) => {
      for (const rec of byUserId.values()) {
        if (rec.stripeCustomerId === customerId) return rec;
      }
      return null;
    }),
    findByStripeSubscriptionId: vi.fn(async (subscriptionId) => {
      for (const rec of byUserId.values()) {
        if (rec.stripeSubscriptionId === subscriptionId) return rec;
      }
      return null;
    }),
    findUserIdentity: vi.fn(async (userId) => identities[userId] ?? null),
    findUserEmail: vi.fn(async (userId) => identities[userId]?.email ?? null),
    upsertCustomer: vi.fn(async (userId, stripeCustomerId) => {
      const existing = byUserId.get(userId);
      const now = new Date();
      const updated: BillingAccountRecord = existing
        ? { ...existing, stripeCustomerId, updatedAt: now }
        : {
            id: `ba_${++seq}`,
            userId,
            stripeCustomerId,
            stripeSubscriptionId: null,
            subscriptionStatus: null,
            subscriptionPriceId: null,
            currentPeriodEnd: null,
            cancelAtPeriodEnd: false,
            createdAt: now,
            updatedAt: now
          };
      byUserId.set(userId, updated);
      return updated;
    }),
    upsertSubscriptionState: vi.fn(async (input) => {
      const existing = byUserId.get(input.userId);
      const now = new Date();
      const updated: BillingAccountRecord = existing
        ? {
            ...existing,
            stripeCustomerId:
              input.stripeCustomerId ?? existing.stripeCustomerId,
            stripeSubscriptionId:
              input.stripeSubscriptionId !== undefined
                ? input.stripeSubscriptionId
                : existing.stripeSubscriptionId,
            subscriptionStatus: input.subscriptionStatus,
            subscriptionPriceId:
              input.subscriptionPriceId !== undefined
                ? input.subscriptionPriceId
                : existing.subscriptionPriceId,
            currentPeriodEnd: input.currentPeriodEnd,
            cancelAtPeriodEnd: input.cancelAtPeriodEnd,
            updatedAt: now
          }
        : {
            id: `ba_${++seq}`,
            userId: input.userId,
            stripeCustomerId: input.stripeCustomerId ?? null,
            stripeSubscriptionId: input.stripeSubscriptionId ?? null,
            subscriptionStatus: input.subscriptionStatus,
            subscriptionPriceId: input.subscriptionPriceId ?? null,
            currentPeriodEnd: input.currentPeriodEnd,
            cancelAtPeriodEnd: input.cancelAtPeriodEnd,
            createdAt: now,
            updatedAt: now
          };
      byUserId.set(input.userId, updated);
      return updated;
    }),
    findPaymentByStripeIds: vi.fn(async (ids) => {
      const found = payments.find(
        (p) =>
          (ids.checkoutSessionId &&
            p.stripeCheckoutSessionId === ids.checkoutSessionId) ||
          (ids.paymentIntentId &&
            p.stripePaymentIntentId === ids.paymentIntentId) ||
          (ids.invoiceId && p.stripeInvoiceId === ids.invoiceId) ||
          (ids.chargeId && p.stripeChargeId === ids.chargeId)
      );
      return found ?? null;
    }),
    upsertPayment: vi.fn(async (input) => {
      const existing = payments.find(
        (p) =>
          (input.stripeCheckoutSessionId &&
            p.stripeCheckoutSessionId === input.stripeCheckoutSessionId) ||
          (input.stripePaymentIntentId &&
            p.stripePaymentIntentId === input.stripePaymentIntentId) ||
          (input.stripeInvoiceId &&
            p.stripeInvoiceId === input.stripeInvoiceId) ||
          (input.stripeChargeId && p.stripeChargeId === input.stripeChargeId)
      );
      const now = new Date();
      if (existing) {
        existing.status = resolveNextStatus(existing.status, input.status);
        existing.packageId = input.packageId ?? existing.packageId;
        existing.coinsAmount =
          input.coinsAmount && input.coinsAmount > 0
            ? input.coinsAmount
            : existing.coinsAmount;
        existing.amountCents =
          input.amountCents > 0 ? input.amountCents : existing.amountCents;
        existing.currency = input.currency || existing.currency;
        existing.stripeCheckoutSessionId =
          input.stripeCheckoutSessionId ?? existing.stripeCheckoutSessionId;
        existing.stripePaymentIntentId =
          input.stripePaymentIntentId ?? existing.stripePaymentIntentId;
        existing.stripeInvoiceId =
          input.stripeInvoiceId ?? existing.stripeInvoiceId;
        existing.stripeChargeId = input.stripeChargeId ?? existing.stripeChargeId;
        existing.receiptUrl = input.receiptUrl ?? existing.receiptUrl;
        existing.updatedAt = now;
        return existing;
      }

      const created: BillingPaymentRecord = {
        id: `pay_${++paySeq}`,
        userId: input.userId,
        kind: input.kind,
        status: input.status,
        packageId: input.packageId ?? null,
        coinsAmount: input.coinsAmount ?? 0,
        amountCents: input.amountCents,
        currency: input.currency,
        stripeCheckoutSessionId: input.stripeCheckoutSessionId ?? null,
        stripePaymentIntentId: input.stripePaymentIntentId ?? null,
        stripeInvoiceId: input.stripeInvoiceId ?? null,
        stripeChargeId: input.stripeChargeId ?? null,
        receiptUrl: input.receiptUrl ?? null,
        refundRequestedAt: null,
        refundReason: null,
        refundedAt: null,
        createdAt: new Date(Date.now() + paySeq),
        updatedAt: now
      };
      payments.push(created);
      return created;
    }),
    listPaymentsByUserId: vi.fn(async (userId) =>
      [...payments]
        .filter((p) => p.userId === userId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    ),
    findPaymentById: vi.fn(
      async (paymentId) => payments.find((p) => p.id === paymentId) ?? null
    ),
    markPaymentRefundRequested: vi.fn(async (paymentId, reason, requestedAt) => {
      const payment = payments.find((p) => p.id === paymentId)!;
      payment.status = "REFUND_REQUESTED";
      payment.refundReason = reason;
      payment.refundRequestedAt = requestedAt;
      payment.updatedAt = new Date();
      return payment;
    }),
    markPaymentRefunded: vi.fn(
      async (paymentId, refundedAt, stripeChargeId, receiptUrl) => {
        const payment = payments.find((p) => p.id === paymentId)!;
        payment.status = "REFUNDED";
        payment.refundedAt = refundedAt;
        if (stripeChargeId) payment.stripeChargeId = stripeChargeId;
        if (receiptUrl) payment.receiptUrl = receiptUrl;
        payment.updatedAt = new Date();
        return payment;
      }
    ),
    createRefundSupportTicket: vi.fn(async (input) => {
      supportTickets.push(input);
    }),
    getPayments: () => payments,
    getSupportTickets: () => supportTickets
  };

  return repo;
};

const createMockStripeAdapter = () => ({
  createCustomer: vi.fn<StripeClientAdapter["createCustomer"]>(async () => ({
    id: "cus_created_1"
  })),
  updateCustomer: vi.fn<StripeClientAdapter["updateCustomer"]>(async () => {}),
  createCheckoutSession: vi.fn<StripeClientAdapter["createCheckoutSession"]>(),
  retrieveCheckoutSession:
    vi.fn<StripeClientAdapter["retrieveCheckoutSession"]>(),
  retrieveCharge: vi.fn<StripeClientAdapter["retrieveCharge"]>(async () => ({
    id: "ch_default",
    receipt_url: "https://pay.stripe.com/receipts/default"
  })),
  createPortalSession: vi.fn<StripeClientAdapter["createPortalSession"]>(),
  constructWebhookEvent: vi.fn<StripeClientAdapter["constructWebhookEvent"]>()
});

describe("BillingService", () => {
  const billingConfig = {
    secretKey: "sk_test_123",
    webhookSecret: "whsec_test_123",
    frontendUrl: "https://playrallies.com/",
    priceIds: {
      starter: "price_starter",
      pro: "price_pro",
      organizer: "price_organizer",
      clubPass: "price_club_pass"
    }
  };

  describe("createCheckoutSession", () => {
    it("creates and persists a Stripe Customer when missing and passes customer + locale to Checkout Session", async () => {
      const walletService = createMockWalletService();
      const repo = createMockBillingRepository();
      const stripe = createMockStripeAdapter();
      stripe.createCustomer.mockResolvedValueOnce({ id: "cus_new_user_1" });
      stripe.createCheckoutSession.mockResolvedValue({
        id: "cs_test_1",
        client_secret: "cs_test_1_secret_abc"
      });

      const service = new BillingService(walletService, billingConfig, repo, stripe);
      const result = await service.createCheckoutSession(
        "user_1",
        "price_starter",
        "pt-BR"
      );

      expect(result).toEqual({
        sessionId: "cs_test_1",
        client_secret: "cs_test_1_secret_abc"
      });
      expect(stripe.createCustomer).toHaveBeenCalledWith({
        email: "hugo@example.com",
        name: "Hugo Calderano",
        userId: "user_1"
      });
      expect(repo.upsertCustomer).toHaveBeenCalledWith(
        "user_1",
        "cus_new_user_1"
      );
      expect(stripe.createCheckoutSession).toHaveBeenCalledWith({
        userId: "user_1",
        priceId: "price_starter",
        mode: "payment",
        coinsAmount: 100,
        packageId: "starter_pack",
        locale: "pt-BR",
        stripeCustomerId: "cus_new_user_1",
        customerEmail: "hugo@example.com"
      });
    });

    it("reuses stored stripeCustomerId, syncs customer metadata, and defaults locale to auto", async () => {
      const walletService = createMockWalletService();
      const repo = createMockBillingRepository([
        { userId: "user_1", stripeCustomerId: "cus_existing_123" }
      ]);
      const stripe = createMockStripeAdapter();
      stripe.createCheckoutSession.mockResolvedValue({
        id: "cs_sub_1",
        client_secret: "cs_sub_1_secret_xyz"
      });

      const service = new BillingService(walletService, billingConfig, repo, stripe);
      await service.createCheckoutSession("user_1", "price_club_pass");

      expect(stripe.createCustomer).not.toHaveBeenCalled();
      expect(stripe.updateCustomer).toHaveBeenCalledWith({
        customerId: "cus_existing_123",
        email: "hugo@example.com",
        name: "Hugo Calderano",
        userId: "user_1"
      });
      expect(stripe.createCheckoutSession).toHaveBeenCalledWith(
        expect.objectContaining({
          mode: "subscription",
          coinsAmount: 500,
          packageId: "club_pass_monthly",
          locale: "auto",
          stripeCustomerId: "cus_existing_123"
        })
      );
    });

    it("rejects recurring subscription checkout with 409 SUBSCRIPTION_ALREADY_ACTIVE when active or trialing", async () => {
      const walletService = createMockWalletService();
      const repo = createMockBillingRepository([
        {
          userId: "user_1",
          stripeCustomerId: "cus_sub_1",
          stripeSubscriptionId: "sub_1",
          subscriptionStatus: "active"
        }
      ]);
      const stripe = createMockStripeAdapter();
      stripe.createCheckoutSession.mockResolvedValue({
        id: "cs_one_time",
        client_secret: "cs_one_time_secret"
      });

      const service = new BillingService(walletService, billingConfig, repo, stripe);

      await expect(
        service.createCheckoutSession("user_1", "price_club_pass", "en")
      ).rejects.toMatchObject({
        code: "SUBSCRIPTION_ALREADY_ACTIVE",
        statusCode: 409
      });
      expect(stripe.createCheckoutSession).not.toHaveBeenCalled();

      await expect(
        service.createCheckoutSession("user_1", "price_starter", "en")
      ).resolves.toMatchObject({
        sessionId: "cs_one_time"
      });
    });

    it("lists all 4 BRL packs in the expected order", () => {
      const walletService = createMockWalletService();
      const repo = createMockBillingRepository();
      const stripe = createMockStripeAdapter();
      const service = new BillingService(walletService, billingConfig, repo, stripe);

      expect(service.listPackages()).toEqual([
        {
          id: "starter_pack",
          priceId: "price_starter",
          coinsAmount: 100,
          kind: "ONE_TIME",
          displayPriceCents: 1500,
          currency: "BRL"
        },
        {
          id: "pro_pack",
          priceId: "price_pro",
          coinsAmount: 350,
          kind: "ONE_TIME",
          displayPriceCents: 4200,
          currency: "BRL"
        },
        {
          id: "organizer_pack",
          priceId: "price_organizer",
          coinsAmount: 800,
          kind: "ONE_TIME",
          displayPriceCents: 8000,
          currency: "BRL"
        },
        {
          id: "club_pass_monthly",
          priceId: "price_club_pass",
          coinsAmount: 500,
          kind: "SUBSCRIPTION",
          displayPriceCents: 4500,
          currency: "BRL"
        }
      ]);
    });

    it("rejects unknown priceId with 400 INVALID_BILLING_PRICE", async () => {
      const walletService = createMockWalletService();
      const repo = createMockBillingRepository();
      const stripe = createMockStripeAdapter();
      const service = new BillingService(walletService, billingConfig, repo, stripe);

      await expect(
        service.createCheckoutSession("user_1", "price_tampered")
      ).rejects.toMatchObject({
        code: "INVALID_BILLING_PRICE",
        statusCode: 400
      });
      expect(stripe.createCheckoutSession).not.toHaveBeenCalled();
    });
  });

  describe("getBillingStatus & createPortalSession", () => {
    it("returns default inactive billing status with user email and name", async () => {
      const walletService = createMockWalletService();
      const repo = createMockBillingRepository();
      const stripe = createMockStripeAdapter();
      const service = new BillingService(walletService, billingConfig, repo, stripe);

      await expect(service.getBillingStatus("user_1")).resolves.toEqual({
        hasCustomer: false,
        hasActiveSubscription: false,
        subscriptionStatus: null,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
        customerEmail: "hugo@example.com",
        customerName: "Hugo Calderano"
      });
    });

    it("returns active subscription status, ISO renewal date, and cancel flag", async () => {
      const walletService = createMockWalletService();
      const periodEnd = new Date("2027-01-17T12:00:00.000Z");
      const repo = createMockBillingRepository([
        {
          userId: "user_1",
          stripeCustomerId: "cus_123",
          stripeSubscriptionId: "sub_123",
          subscriptionStatus: "active",
          currentPeriodEnd: periodEnd,
          cancelAtPeriodEnd: true
        }
      ]);
      const stripe = createMockStripeAdapter();
      const service = new BillingService(walletService, billingConfig, repo, stripe);

      await expect(service.getBillingStatus("user_1")).resolves.toEqual({
        hasCustomer: true,
        hasActiveSubscription: true,
        subscriptionStatus: "active",
        currentPeriodEnd: "2027-01-17T12:00:00.000Z",
        cancelAtPeriodEnd: true,
        customerEmail: "hugo@example.com",
        customerName: "Hugo Calderano"
      });
    });

    it("creates a localized Customer Portal session when stripeCustomerId exists", async () => {
      const walletService = createMockWalletService();
      const repo = createMockBillingRepository([
        { userId: "user_1", stripeCustomerId: "cus_portal_1" }
      ]);
      const stripe = createMockStripeAdapter();
      stripe.createPortalSession.mockResolvedValue({
        url: "https://billing.stripe.com/p/session/test_123"
      });
      const service = new BillingService(walletService, billingConfig, repo, stripe);

      const res = await service.createPortalSession("user_1", "pt-BR");

      expect(res).toEqual({
        url: "https://billing.stripe.com/p/session/test_123"
      });
      expect(stripe.createPortalSession).toHaveBeenCalledWith({
        customerId: "cus_portal_1",
        returnUrl: "https://playrallies.com/pt-BR/wallet",
        locale: "pt-BR"
      });
    });

    it("rejects portal creation with 404 BILLING_CUSTOMER_NOT_FOUND when user has no stripeCustomerId", async () => {
      const walletService = createMockWalletService();
      const repo = createMockBillingRepository();
      const stripe = createMockStripeAdapter();
      const service = new BillingService(walletService, billingConfig, repo, stripe);

      await expect(
        service.createPortalSession("user_1", "en")
      ).rejects.toMatchObject({
        code: "BILLING_CUSTOMER_NOT_FOUND",
        statusCode: 404
      });
      expect(stripe.createPortalSession).not.toHaveBeenCalled();
    });
  });

  describe("verifyAndProcessWebhook", () => {
    it("grants credits upon verified checkout.session.completed, links customer, and records payment", async () => {
      const walletService = createMockWalletService();
      walletService.grantCredits
        .mockResolvedValueOnce({ alreadyProcessed: false })
        .mockResolvedValueOnce({ alreadyProcessed: true });

      const repo = createMockBillingRepository();
      const stripe = createMockStripeAdapter();
      stripe.constructWebhookEvent.mockReturnValue({
        id: "evt_1",
        type: "checkout.session.completed",
        data: {
          object: {
            id: "cs_test_1",
            mode: "payment",
            payment_status: "paid",
            amount_total: 1500,
            currency: "brl",
            customer: "cus_buyer_1",
            client_reference_id: "user_1",
            payment_intent: {
              id: "pi_test_1",
              latest_charge: {
                id: "ch_test_1",
                receipt_url: "https://pay.stripe.com/receipts/ch_test_1"
              }
            },
            metadata: {
              userId: "user_1",
              packageId: "starter_pack",
              coinsAmount: "100"
            }
          }
        }
      });

      const service = new BillingService(walletService, billingConfig, repo, stripe);
      const first = await service.verifyAndProcessWebhook(
        Buffer.from("{}"),
        "sig_valid"
      );
      const second = await service.verifyAndProcessWebhook(
        Buffer.from("{}"),
        "sig_valid"
      );

      expect(first).toEqual({
        received: true,
        eventType: "checkout.session.completed",
        action: "credited"
      });
      expect(second).toEqual({
        received: true,
        eventType: "checkout.session.completed",
        action: "already_processed"
      });
      expect(repo.upsertCustomer).toHaveBeenCalledWith("user_1", "cus_buyer_1");

      const list = await service.listPayments("user_1");
      expect(list).toHaveLength(1);
      expect(list[0]).toMatchObject({
        kind: "ONE_TIME",
        status: "PAID",
        packageId: "starter_pack",
        coinsAmount: 100,
        amountCents: 1500,
        currency: "BRL",
        receiptUrl: "https://pay.stripe.com/receipts/ch_test_1",
        canRequestRefund: true
      });
    });

    it("records payment on payment_intent.succeeded and marks REFUNDED on charge.refunded", async () => {
      const walletService = createMockWalletService();
      const repo = createMockBillingRepository([
        { userId: "user_1", stripeCustomerId: "cus_pi_1" }
      ]);
      const stripe = createMockStripeAdapter();
      stripe.retrieveCharge.mockResolvedValueOnce({
        id: "ch_pi_1",
        receipt_url: "https://pay.stripe.com/receipts/ch_pi_1"
      });

      stripe.constructWebhookEvent
        .mockReturnValueOnce({
          id: "evt_pi_ok",
          type: "payment_intent.succeeded",
          data: {
            object: {
              id: "pi_rec_1",
              customer: "cus_pi_1",
              latest_charge: "ch_pi_1",
              amount_received: 4200,
              currency: "brl",
              metadata: {
                packageId: "pro_pack",
                coinsAmount: "350"
              }
            }
          }
        })
        .mockReturnValueOnce({
          id: "evt_refunded",
          type: "charge.refunded",
          data: {
            object: {
              id: "ch_pi_1",
              payment_intent: "pi_rec_1",
              receipt_url: "https://pay.stripe.com/receipts/ch_pi_1_refund"
            }
          }
        });

      const service = new BillingService(walletService, billingConfig, repo, stripe);

      const piRes = await service.verifyAndProcessWebhook(
        Buffer.from("{}"),
        "sig_valid"
      );
      expect(piRes.action).toBe("payment_recorded");

      let payments = await service.listPayments("user_1");
      expect(payments[0]).toMatchObject({
        status: "PAID",
        packageId: "pro_pack",
        coinsAmount: 350,
        amountCents: 4200,
        receiptUrl: "https://pay.stripe.com/receipts/ch_pi_1",
        canRequestRefund: true
      });

      const refRes = await service.verifyAndProcessWebhook(
        Buffer.from("{}"),
        "sig_valid"
      );
      expect(refRes.action).toBe("refund_recorded");

      payments = await service.listPayments("user_1");
      expect(payments[0]).toMatchObject({
        status: "REFUNDED",
        canRequestRefund: false,
        receiptUrl: "https://pay.stripe.com/receipts/ch_pi_1_refund"
      });
    });

    it("grants recurring credits and records subscription payment upon verified invoice.paid", async () => {
      const walletService = createMockWalletService();
      walletService.grantCredits.mockResolvedValueOnce({
        alreadyProcessed: false
      });

      const repo = createMockBillingRepository([
        { userId: "user_1", stripeCustomerId: "cus_sub_1" }
      ]);
      const stripe = createMockStripeAdapter();
      stripe.constructWebhookEvent.mockReturnValue({
        id: "evt_2",
        type: "invoice.paid",
        data: {
          object: {
            id: "in_test_1",
            customer: "cus_sub_1",
            amount_paid: 4500,
            currency: "brl",
            hosted_invoice_url: "https://invoice.stripe.com/i/in_test_1",
            parent: {
              subscription_details: {
                metadata: {
                  packageId: "club_pass_monthly",
                  coinsAmount: "500"
                }
              }
            }
          }
        }
      });

      const service = new BillingService(walletService, billingConfig, repo, stripe);
      const res = await service.verifyAndProcessWebhook(
        Buffer.from("{}"),
        "sig_valid"
      );

      expect(res).toEqual({
        received: true,
        eventType: "invoice.paid",
        action: "credited"
      });
      const payments = await service.listPayments("user_1");
      expect(payments[0]).toMatchObject({
        kind: "SUBSCRIPTION",
        status: "PAID",
        packageId: "club_pass_monthly",
        coinsAmount: 500,
        amountCents: 4500,
        receiptUrl: "https://invoice.stripe.com/i/in_test_1",
        canRequestRefund: false
      });
    });

    it("syncs subscription lifecycle events including items.data[0].current_period_end and cancellation", async () => {
      const walletService = createMockWalletService();
      const repo = createMockBillingRepository([
        { userId: "user_1", stripeCustomerId: "cus_lifecycle_1" }
      ]);
      const stripe = createMockStripeAdapter();
      const periodUnix = 1800000000;

      stripe.constructWebhookEvent
        .mockReturnValueOnce({
          id: "evt_sub_updated",
          type: "customer.subscription.updated",
          data: {
            object: {
              id: "sub_life_1",
              customer: "cus_lifecycle_1",
              status: "active",
              cancel_at_period_end: true,
              items: {
                data: [
                  {
                    current_period_end: periodUnix,
                    price: { id: "price_club_pass" }
                  }
                ]
              }
            }
          }
        })
        .mockReturnValueOnce({
          id: "evt_sub_deleted",
          type: "customer.subscription.deleted",
          data: {
            object: {
              id: "sub_life_1",
              customer: "cus_lifecycle_1",
              status: "canceled",
              cancel_at_period_end: false,
              current_period_end: periodUnix
            }
          }
        });

      const service = new BillingService(walletService, billingConfig, repo, stripe);
      await service.verifyAndProcessWebhook(Buffer.from("{}"), "sig_valid");
      expect(await service.getBillingStatus("user_1")).toMatchObject({
        hasCustomer: true,
        hasActiveSubscription: true,
        subscriptionStatus: "active",
        cancelAtPeriodEnd: true
      });

      await service.verifyAndProcessWebhook(Buffer.from("{}"), "sig_valid");
      expect(await service.getBillingStatus("user_1")).toMatchObject({
        hasCustomer: true,
        hasActiveSubscription: false,
        subscriptionStatus: "canceled"
      });
    });

    it("rejects missing or invalid stripe-signature with 400 WEBHOOK_VERIFICATION_FAILED", async () => {
      const walletService = createMockWalletService();
      const repo = createMockBillingRepository();
      const stripe = createMockStripeAdapter();
      stripe.constructWebhookEvent.mockImplementation(() => {
        throw new Error("Invalid signature");
      });

      const service = new BillingService(walletService, billingConfig, repo, stripe);

      await expect(
        service.verifyAndProcessWebhook(Buffer.from("{}"), undefined)
      ).rejects.toBeInstanceOf(AppError);

      await expect(
        service.verifyAndProcessWebhook(Buffer.from("{}"), "bad_sig")
      ).rejects.toMatchObject({
        code: "WEBHOOK_VERIFICATION_FAILED",
        statusCode: 400
      });
      expect(walletService.grantCredits).not.toHaveBeenCalled();
    });
  });

  describe("requestRefund", () => {
    it("marks an eligible one-time payment as REFUND_REQUESTED, creates a support ticket, and blocks duplicate requests", async () => {
      const walletService = createMockWalletService();
      walletService.grantCredits.mockResolvedValueOnce({
        alreadyProcessed: false,
        wallet: { balance: 100 }
      });

      const repo = createMockBillingRepository();
      const stripe = createMockStripeAdapter();
      stripe.retrieveCheckoutSession.mockResolvedValue({
        id: "cs_ref_1",
        status: "complete",
        mode: "payment",
        payment_status: "paid",
        amount_total: 1500,
        currency: "brl",
        customer: "cus_ref_1",
        client_reference_id: "user_1",
        metadata: {
          userId: "user_1",
          packageId: "starter_pack",
          coinsAmount: "100"
        },
        payment_intent: {
          id: "pi_ref_1",
          latest_charge: {
            id: "ch_ref_1",
            receipt_url: "https://pay.stripe.com/receipts/ch_ref_1"
          }
        }
      });

      const service = new BillingService(walletService, billingConfig, repo, stripe);
      await service.syncCheckoutSession("user_1", "cs_ref_1");

      const payments = await service.listPayments("user_1");
      expect(payments).toHaveLength(1);
      const paymentId = payments[0]!.id;

      const refundRes = await service.requestRefund(
        "user_1",
        paymentId,
        "Bought wrong pack by mistake"
      );
      expect(refundRes.payment).toMatchObject({
        id: paymentId,
        status: "REFUND_REQUESTED",
        refundReason: "Bought wrong pack by mistake",
        canRequestRefund: false
      });
      expect(repo.getSupportTickets()).toHaveLength(1);
      expect(repo.getSupportTickets()[0]!.description).toContain(
        "Bought wrong pack by mistake"
      );

      await expect(
        service.requestRefund("user_1", paymentId, "Again")
      ).rejects.toMatchObject({
        code: "REFUND_ALREADY_REQUESTED",
        statusCode: 409
      });
    });

    it("rejects refund requests for subscriptions with 400 REFUND_NOT_ELIGIBLE", async () => {
      const walletService = createMockWalletService();
      const repo = createMockBillingRepository();
      const payment = await repo.upsertPayment({
        userId: "user_1",
        kind: "SUBSCRIPTION",
        status: "PAID",
        packageId: "club_pass_monthly",
        coinsAmount: 500,
        amountCents: 4500,
        currency: "brl",
        stripeInvoiceId: "in_sub_ref_1"
      });
      const stripe = createMockStripeAdapter();
      const service = new BillingService(walletService, billingConfig, repo, stripe);

      await expect(
        service.requestRefund("user_1", payment.id, "Cancel")
      ).rejects.toMatchObject({
        code: "REFUND_NOT_ELIGIBLE",
        statusCode: 400
      });
    });
  });

  describe("syncCheckoutSession", () => {
    it("credits a completed paid one-time checkout session, persists customer ID, and records receipt URL", async () => {
      const walletService = createMockWalletService();
      walletService.grantCredits
        .mockResolvedValueOnce({
          alreadyProcessed: false,
          wallet: { balance: 100 }
        })
        .mockResolvedValueOnce({
          alreadyProcessed: true,
          wallet: { balance: 100 }
        });

      const repo = createMockBillingRepository();
      const stripe = createMockStripeAdapter();
      stripe.retrieveCheckoutSession.mockResolvedValue({
        id: "cs_test_1",
        status: "complete",
        mode: "payment",
        payment_status: "paid",
        amount_total: 1500,
        currency: "brl",
        customer: "cus_sync_1",
        client_reference_id: "user_1",
        metadata: {
          userId: "user_1",
          packageId: "starter_pack",
          coinsAmount: "100"
        },
        payment_intent: {
          id: "pi_sync_1",
          latest_charge: {
            id: "ch_sync_1",
            receipt_url: "https://pay.stripe.com/receipts/ch_sync_1"
          }
        }
      });

      const service = new BillingService(walletService, billingConfig, repo, stripe);
      const first = await service.syncCheckoutSession("user_1", "cs_test_1");
      const second = await service.syncCheckoutSession("user_1", "cs_test_1");

      expect(first).toEqual({ status: "credited", balance: 100 });
      expect(second).toEqual({ status: "already_processed", balance: 100 });
      expect(repo.upsertCustomer).toHaveBeenCalledWith("user_1", "cus_sync_1");
      const payments = await service.listPayments("user_1");
      expect(payments).toHaveLength(1);
      expect(payments[0]!.receiptUrl).toBe(
        "https://pay.stripe.com/receipts/ch_sync_1"
      );
    });

    it("credits a completed subscription session and immediately syncs expanded subscription status", async () => {
      const walletService = createMockWalletService();
      walletService.grantCredits.mockResolvedValueOnce({
        alreadyProcessed: false,
        wallet: { balance: 500 }
      });

      const repo = createMockBillingRepository();
      const stripe = createMockStripeAdapter();
      const periodUnix = 1805000000;
      stripe.retrieveCheckoutSession.mockResolvedValue({
        id: "cs_sub_1",
        status: "complete",
        mode: "subscription",
        payment_status: "paid",
        customer: "cus_sub_sync_1",
        client_reference_id: "user_1",
        metadata: {
          userId: "user_1",
          packageId: "club_pass_monthly",
          coinsAmount: "500"
        },
        subscription: {
          id: "sub_sync_1",
          status: "active",
          cancel_at_period_end: false,
          items: {
            data: [
              {
                current_period_end: periodUnix,
                price: { id: "price_club_pass" }
              }
            ]
          }
        },
        invoice: {
          id: "in_sub_1",
          status: "paid",
          amount_paid: 4500,
          currency: "brl",
          hosted_invoice_url: "https://invoice.stripe.com/i/in_sub_1"
        }
      });

      const service = new BillingService(walletService, billingConfig, repo, stripe);
      const result = await service.syncCheckoutSession("user_1", "cs_sub_1");

      expect(result).toEqual({ status: "credited", balance: 500 });
      await expect(service.getBillingStatus("user_1")).resolves.toMatchObject({
        hasCustomer: true,
        hasActiveSubscription: true,
        subscriptionStatus: "active",
        currentPeriodEnd: new Date(periodUnix * 1000).toISOString(),
        cancelAtPeriodEnd: false
      });
    });

    it("returns pending with current balance when checkout session is not complete or paid", async () => {
      const walletService = createMockWalletService();
      walletService.getBalance.mockResolvedValueOnce({ balance: 50 });

      const repo = createMockBillingRepository();
      const stripe = createMockStripeAdapter();
      stripe.retrieveCheckoutSession.mockResolvedValue({
        id: "cs_open_1",
        status: "open",
        mode: "payment",
        payment_status: "unpaid",
        client_reference_id: "user_1",
        metadata: {
          userId: "user_1",
          coinsAmount: "100"
        }
      });

      const service = new BillingService(walletService, billingConfig, repo, stripe);
      const result = await service.syncCheckoutSession("user_1", "cs_open_1");

      expect(result).toEqual({ status: "pending", balance: 50 });
      expect(walletService.grantCredits).not.toHaveBeenCalled();
    });

    it("rejects syncing a session owned by a different user with 403 FORBIDDEN", async () => {
      const walletService = createMockWalletService();
      const repo = createMockBillingRepository();
      const stripe = createMockStripeAdapter();
      stripe.retrieveCheckoutSession.mockResolvedValue({
        id: "cs_other_1",
        status: "complete",
        mode: "payment",
        payment_status: "paid",
        client_reference_id: "user_other",
        metadata: {
          userId: "user_other",
          coinsAmount: "100"
        }
      });

      const service = new BillingService(walletService, billingConfig, repo, stripe);

      await expect(
        service.syncCheckoutSession("user_1", "cs_other_1")
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        statusCode: 403
      });
      expect(walletService.grantCredits).not.toHaveBeenCalled();
    });

    it("maps Stripe 404 resource_missing errors to 404 CHECKOUT_SESSION_NOT_FOUND", async () => {
      const walletService = createMockWalletService();
      const repo = createMockBillingRepository();
      const stripe = createMockStripeAdapter();
      stripe.retrieveCheckoutSession.mockRejectedValue(
        Object.assign(new Error("No such checkout.session"), {
          statusCode: 404,
          code: "resource_missing"
        })
      );

      const service = new BillingService(walletService, billingConfig, repo, stripe);

      await expect(
        service.syncCheckoutSession("user_1", "cs_missing_1")
      ).rejects.toMatchObject({
        code: "CHECKOUT_SESSION_NOT_FOUND",
        statusCode: 404
      });
      expect(walletService.grantCredits).not.toHaveBeenCalled();
    });
  });
});
