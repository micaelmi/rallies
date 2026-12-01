-- CreateEnum
CREATE TYPE "ClubTier" AS ENUM ('FREE', 'STANDARD', 'SUPER');

-- AlterTable
ALTER TABLE "Club" ADD COLUMN     "addressComplement" VARCHAR(160),
ADD COLUMN     "billingCycleKey" VARCHAR(36),
ADD COLUMN     "cep" VARCHAR(20),
ADD COLUMN     "lastBilledAt" TIMESTAMP(3),
ADD COLUMN     "monthlyCoinCost" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "nextBillingAt" TIMESTAMP(3),
ADD COLUMN     "otherContacts" TEXT,
ADD COLUMN     "pricesDescription" TEXT,
ADD COLUMN     "tier" "ClubTier" NOT NULL DEFAULT 'FREE';

-- CreateIndex
CREATE INDEX "Club_tier_status_idx" ON "Club"("tier", "status");

-- CreateIndex
CREATE INDEX "Club_status_nextBillingAt_idx" ON "Club"("status", "nextBillingAt");
