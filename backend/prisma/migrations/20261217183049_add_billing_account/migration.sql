-- CreateTable
CREATE TABLE "BillingAccount" (
    "id" VARCHAR(191) NOT NULL,
    "userId" VARCHAR(191) NOT NULL,
    "stripeCustomerId" VARCHAR(191),
    "stripeSubscriptionId" VARCHAR(191),
    "subscriptionStatus" VARCHAR(40),
    "subscriptionPriceId" VARCHAR(191),
    "currentPeriodEnd" TIMESTAMP(3),
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BillingAccount_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BillingAccount_userId_key" ON "BillingAccount"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "BillingAccount_stripeCustomerId_key" ON "BillingAccount"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "BillingAccount_stripeSubscriptionId_key" ON "BillingAccount"("stripeSubscriptionId");

-- AddForeignKey
ALTER TABLE "BillingAccount" ADD CONSTRAINT "BillingAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "TournamentMatch_tournamentCategoryEntryId_stageType_roundNumber" RENAME TO "TournamentMatch_tournamentCategoryEntryId_stageType_roundNu_idx";

-- RenameIndex
ALTER INDEX "TournamentParticipant_tournamentCategoryEntryId_leaguePlayerId_" RENAME TO "TournamentParticipant_tournamentCategoryEntryId_leaguePlaye_key";
