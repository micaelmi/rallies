-- CreateEnum
CREATE TYPE "BillingPaymentKind" AS ENUM ('ONE_TIME', 'SUBSCRIPTION');

-- CreateEnum
CREATE TYPE "BillingPaymentStatus" AS ENUM ('PENDING', 'PAID', 'REFUND_REQUESTED', 'REFUNDED', 'FAILED');

-- CreateTable
CREATE TABLE "BillingPayment" (
    "id" VARCHAR(191) NOT NULL,
    "userId" VARCHAR(191) NOT NULL,
    "kind" "BillingPaymentKind" NOT NULL,
    "status" "BillingPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "packageId" VARCHAR(80),
    "coinsAmount" INTEGER NOT NULL DEFAULT 0,
    "amountCents" INTEGER NOT NULL,
    "currency" VARCHAR(10) NOT NULL,
    "stripeCheckoutSessionId" VARCHAR(191),
    "stripePaymentIntentId" VARCHAR(191),
    "stripeInvoiceId" VARCHAR(191),
    "stripeChargeId" VARCHAR(191),
    "receiptUrl" VARCHAR(2048),
    "refundRequestedAt" TIMESTAMP(3),
    "refundReason" VARCHAR(500),
    "refundedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BillingPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BillingPayment_stripeCheckoutSessionId_key" ON "BillingPayment"("stripeCheckoutSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "BillingPayment_stripePaymentIntentId_key" ON "BillingPayment"("stripePaymentIntentId");

-- CreateIndex
CREATE UNIQUE INDEX "BillingPayment_stripeInvoiceId_key" ON "BillingPayment"("stripeInvoiceId");

-- CreateIndex
CREATE UNIQUE INDEX "BillingPayment_stripeChargeId_key" ON "BillingPayment"("stripeChargeId");

-- CreateIndex
CREATE INDEX "BillingPayment_userId_createdAt_idx" ON "BillingPayment"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "BillingPayment" ADD CONSTRAINT "BillingPayment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
