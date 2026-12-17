import type { PrismaClient } from "@prisma/client";

export type BillingUserIdentity = {
  id: string;
  email: string;
  name: string | null;
};

export type BillingAccountRecord = {
  id: string;
  userId: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: string | null;
  subscriptionPriceId: string | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type BillingPaymentKindValue = "ONE_TIME" | "SUBSCRIPTION";

export type BillingPaymentStatusValue =
  | "PENDING"
  | "PAID"
  | "REFUND_REQUESTED"
  | "REFUNDED"
  | "FAILED";

export type BillingPaymentRecord = {
  id: string;
  userId: string;
  kind: BillingPaymentKindValue;
  status: BillingPaymentStatusValue;
  packageId: string | null;
  coinsAmount: number;
  amountCents: number;
  currency: string;
  stripeCheckoutSessionId: string | null;
  stripePaymentIntentId: string | null;
  stripeInvoiceId: string | null;
  stripeChargeId: string | null;
  receiptUrl: string | null;
  refundRequestedAt: Date | null;
  refundReason: string | null;
  refundedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type UpsertSubscriptionStateInput = {
  userId: string;
  stripeCustomerId?: string | null | undefined;
  stripeSubscriptionId?: string | null | undefined;
  subscriptionStatus: string | null;
  subscriptionPriceId?: string | null | undefined;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
};

export type UpsertBillingPaymentInput = {
  userId: string;
  kind: BillingPaymentKindValue;
  status: BillingPaymentStatusValue;
  packageId?: string | null | undefined;
  coinsAmount?: number | undefined;
  amountCents: number;
  currency: string;
  stripeCheckoutSessionId?: string | null | undefined;
  stripePaymentIntentId?: string | null | undefined;
  stripeInvoiceId?: string | null | undefined;
  stripeChargeId?: string | null | undefined;
  receiptUrl?: string | null | undefined;
};

export interface BillingRepository {
  findByUserId(userId: string): Promise<BillingAccountRecord | null>;
  findByStripeCustomerId(
    stripeCustomerId: string
  ): Promise<BillingAccountRecord | null>;
  findByStripeSubscriptionId(
    stripeSubscriptionId: string
  ): Promise<BillingAccountRecord | null>;
  findUserIdentity(userId: string): Promise<BillingUserIdentity | null>;
  findUserEmail(userId: string): Promise<string | null>;
  upsertCustomer(
    userId: string,
    stripeCustomerId: string
  ): Promise<BillingAccountRecord>;
  upsertSubscriptionState(
    input: UpsertSubscriptionStateInput
  ): Promise<BillingAccountRecord>;
  upsertPayment(input: UpsertBillingPaymentInput): Promise<BillingPaymentRecord>;
  listPaymentsByUserId(
    userId: string,
    limit?: number
  ): Promise<BillingPaymentRecord[]>;
  findPaymentById(paymentId: string): Promise<BillingPaymentRecord | null>;
  findPaymentByStripeIds(ids: {
    paymentIntentId?: string | null | undefined;
    chargeId?: string | null | undefined;
    invoiceId?: string | null | undefined;
    checkoutSessionId?: string | null | undefined;
  }): Promise<BillingPaymentRecord | null>;
  markPaymentRefundRequested(
    paymentId: string,
    reason: string | null,
    requestedAt: Date
  ): Promise<BillingPaymentRecord>;
  markPaymentRefunded(
    paymentId: string,
    refundedAt: Date,
    stripeChargeId?: string | null | undefined,
    receiptUrl?: string | null | undefined
  ): Promise<BillingPaymentRecord>;
  createRefundSupportTicket(input: {
    userId: string;
    title: string;
    description: string;
  }): Promise<void>;
}

const resolveNextPaymentStatus = (
  existingStatus: BillingPaymentStatusValue,
  nextStatus: BillingPaymentStatusValue
): BillingPaymentStatusValue => {
  if (existingStatus === "REFUNDED") {
    return "REFUNDED";
  }
  if (existingStatus === "REFUND_REQUESTED" && nextStatus !== "REFUNDED") {
    return "REFUND_REQUESTED";
  }
  if (existingStatus === "PAID" && nextStatus === "PENDING") {
    return "PAID";
  }
  return nextStatus;
};

export class PrismaBillingRepository implements BillingRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async findByUserId(
    userId: string
  ): Promise<BillingAccountRecord | null> {
    return this.prisma.billingAccount.findUnique({
      where: { userId }
    });
  }

  public async findByStripeCustomerId(
    stripeCustomerId: string
  ): Promise<BillingAccountRecord | null> {
    return this.prisma.billingAccount.findUnique({
      where: { stripeCustomerId }
    });
  }

  public async findByStripeSubscriptionId(
    stripeSubscriptionId: string
  ): Promise<BillingAccountRecord | null> {
    return this.prisma.billingAccount.findUnique({
      where: { stripeSubscriptionId }
    });
  }

  public async findUserIdentity(
    userId: string
  ): Promise<BillingUserIdentity | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        firstName: true,
        lastName: true
      }
    });
    if (!user) {
      return null;
    }

    const joined = [user.firstName, user.lastName]
      .filter((part): part is string => Boolean(part && part.trim().length > 0))
      .join(" ")
      .trim();

    const name =
      user.fullName && user.fullName.trim().length > 0
        ? user.fullName.trim()
        : joined.length > 0
          ? joined
          : null;

    return {
      id: user.id,
      email: user.email,
      name
    };
  }

  public async findUserEmail(userId: string): Promise<string | null> {
    const identity = await this.findUserIdentity(userId);
    return identity?.email ?? null;
  }

  public async upsertCustomer(
    userId: string,
    stripeCustomerId: string
  ): Promise<BillingAccountRecord> {
    return this.prisma.billingAccount.upsert({
      where: { userId },
      create: {
        userId,
        stripeCustomerId
      },
      update: {
        stripeCustomerId
      }
    });
  }

  public async upsertSubscriptionState(
    input: UpsertSubscriptionStateInput
  ): Promise<BillingAccountRecord> {
    return this.prisma.billingAccount.upsert({
      where: { userId: input.userId },
      create: {
        userId: input.userId,
        stripeCustomerId: input.stripeCustomerId ?? null,
        stripeSubscriptionId: input.stripeSubscriptionId ?? null,
        subscriptionStatus: input.subscriptionStatus,
        subscriptionPriceId: input.subscriptionPriceId ?? null,
        currentPeriodEnd: input.currentPeriodEnd,
        cancelAtPeriodEnd: input.cancelAtPeriodEnd
      },
      update: {
        ...(input.stripeCustomerId
          ? { stripeCustomerId: input.stripeCustomerId }
          : {}),
        ...(input.stripeSubscriptionId !== undefined
          ? { stripeSubscriptionId: input.stripeSubscriptionId }
          : {}),
        subscriptionStatus: input.subscriptionStatus,
        ...(input.subscriptionPriceId !== undefined
          ? { subscriptionPriceId: input.subscriptionPriceId }
          : {}),
        currentPeriodEnd: input.currentPeriodEnd,
        cancelAtPeriodEnd: input.cancelAtPeriodEnd
      }
    });
  }

  public async findPaymentByStripeIds(ids: {
    paymentIntentId?: string | null | undefined;
    chargeId?: string | null | undefined;
    invoiceId?: string | null | undefined;
    checkoutSessionId?: string | null | undefined;
  }): Promise<BillingPaymentRecord | null> {
    const orConditions: Array<Record<string, string>> = [];
    if (ids.checkoutSessionId) {
      orConditions.push({ stripeCheckoutSessionId: ids.checkoutSessionId });
    }
    if (ids.paymentIntentId) {
      orConditions.push({ stripePaymentIntentId: ids.paymentIntentId });
    }
    if (ids.invoiceId) {
      orConditions.push({ stripeInvoiceId: ids.invoiceId });
    }
    if (ids.chargeId) {
      orConditions.push({ stripeChargeId: ids.chargeId });
    }

    if (orConditions.length === 0) {
      return null;
    }

    return this.prisma.billingPayment.findFirst({
      where: { OR: orConditions }
    });
  }

  public async upsertPayment(
    input: UpsertBillingPaymentInput
  ): Promise<BillingPaymentRecord> {
    const existing = await this.findPaymentByStripeIds({
      checkoutSessionId: input.stripeCheckoutSessionId,
      paymentIntentId: input.stripePaymentIntentId,
      invoiceId: input.stripeInvoiceId,
      chargeId: input.stripeChargeId
    });

    if (existing) {
      const nextStatus = resolveNextPaymentStatus(existing.status, input.status);
      return this.prisma.billingPayment.update({
        where: { id: existing.id },
        data: {
          status: nextStatus,
          packageId: input.packageId ?? existing.packageId,
          coinsAmount:
            input.coinsAmount && input.coinsAmount > 0
              ? input.coinsAmount
              : existing.coinsAmount,
          amountCents:
            input.amountCents > 0 ? input.amountCents : existing.amountCents,
          currency: input.currency || existing.currency,
          stripeCheckoutSessionId:
            input.stripeCheckoutSessionId ?? existing.stripeCheckoutSessionId,
          stripePaymentIntentId:
            input.stripePaymentIntentId ?? existing.stripePaymentIntentId,
          stripeInvoiceId: input.stripeInvoiceId ?? existing.stripeInvoiceId,
          stripeChargeId: input.stripeChargeId ?? existing.stripeChargeId,
          receiptUrl: input.receiptUrl ?? existing.receiptUrl
        }
      });
    }

    return this.prisma.billingPayment.create({
      data: {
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
        receiptUrl: input.receiptUrl ?? null
      }
    });
  }

  public async listPaymentsByUserId(
    userId: string,
    limit = 50
  ): Promise<BillingPaymentRecord[]> {
    return this.prisma.billingPayment.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit
    });
  }

  public async findPaymentById(
    paymentId: string
  ): Promise<BillingPaymentRecord | null> {
    return this.prisma.billingPayment.findUnique({
      where: { id: paymentId }
    });
  }

  public async markPaymentRefundRequested(
    paymentId: string,
    reason: string | null,
    requestedAt: Date
  ): Promise<BillingPaymentRecord> {
    return this.prisma.billingPayment.update({
      where: { id: paymentId },
      data: {
        status: "REFUND_REQUESTED",
        refundRequestedAt: requestedAt,
        refundReason: reason
      }
    });
  }

  public async markPaymentRefunded(
    paymentId: string,
    refundedAt: Date,
    stripeChargeId?: string | null | undefined,
    receiptUrl?: string | null | undefined
  ): Promise<BillingPaymentRecord> {
    return this.prisma.billingPayment.update({
      where: { id: paymentId },
      data: {
        status: "REFUNDED",
        refundedAt,
        ...(stripeChargeId ? { stripeChargeId } : {}),
        ...(receiptUrl ? { receiptUrl } : {})
      }
    });
  }

  public async createRefundSupportTicket(input: {
    userId: string;
    title: string;
    description: string;
  }): Promise<void> {
    await this.prisma.supportTicket.create({
      data: {
        createdById: input.userId,
        type: "SUPPORT",
        status: "OPEN",
        title: input.title.slice(0, 160),
        description: input.description
      }
    });
  }
}
