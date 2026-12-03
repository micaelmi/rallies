-- CreateEnum
CREATE TYPE "LeagueVisibility" AS ENUM ('PUBLIC', 'PRIVATE');

-- CreateEnum
CREATE TYPE "LeagueBillingStatus" AS ENUM ('ACTIVE', 'EXPIRED');

-- CreateEnum
CREATE TYPE "LeagueMemberRole" AS ENUM ('OWNER', 'ADMIN');

-- CreateEnum
CREATE TYPE "LeaguePlayerLinkStatus" AS ENUM ('UNLINKED', 'PENDING', 'ACCEPTED', 'DECLINED');

-- CreateEnum
CREATE TYPE "TournamentStatus" AS ENUM ('DRAFT', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TournamentMode" AS ENUM ('MANUAL_RESULTS', 'MANAGED_BRACKET');

-- CreateEnum
CREATE TYPE "TournamentCategoryEntryStatus" AS ENUM ('ACTIVE', 'CANCELLED_NO_QUORUM');

-- CreateTable
CREATE TABLE "League" (
  "id" VARCHAR(191) NOT NULL,
  "slug" VARCHAR(80) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "description" VARCHAR(2000),
  "logoUrl" VARCHAR(2048),
  "ownerId" VARCHAR(191) NOT NULL,
  "visibility" "LeagueVisibility" NOT NULL DEFAULT 'PUBLIC',
  "monthlyCoinCost" INTEGER NOT NULL DEFAULT 200,
  "billingStatus" "LeagueBillingStatus" NOT NULL DEFAULT 'ACTIVE',
  "lastBilledAt" TIMESTAMP(3),
  "billingExpiresAt" TIMESTAMP(3),
  "billingCycleKey" VARCHAR(36),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "League_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeagueMember" (
  "id" VARCHAR(191) NOT NULL,
  "leagueId" VARCHAR(191) NOT NULL,
  "userId" VARCHAR(191) NOT NULL,
  "role" "LeagueMemberRole" NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "LeagueMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeagueSeason" (
  "id" VARCHAR(191) NOT NULL,
  "leagueId" VARCHAR(191) NOT NULL,
  "name" VARCHAR(80) NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "LeagueSeason_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeagueCategory" (
  "id" VARCHAR(191) NOT NULL,
  "seasonId" VARCHAR(191) NOT NULL,
  "code" VARCHAR(40) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "description" VARCHAR(500),
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "awardsYearEndPrizes" BOOLEAN NOT NULL DEFAULT true,
  "matchFormat" "MatchFormat" NOT NULL DEFAULT 'SINGLES',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "LeagueCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaguePointScheme" (
  "id" VARCHAR(191) NOT NULL,
  "leagueId" VARCHAR(191) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "rules" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "LeaguePointScheme_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaguePlayer" (
  "id" VARCHAR(191) NOT NULL,
  "leagueId" VARCHAR(191) NOT NULL,
  "displayName" VARCHAR(120) NOT NULL,
  "normalizedName" VARCHAR(120) NOT NULL,
  "clubName" VARCHAR(120),
  "affiliation" VARCHAR(120),
  "countryCode" VARCHAR(8),
  "userId" VARCHAR(191),
  "linkStatus" "LeaguePlayerLinkStatus" NOT NULL DEFAULT 'UNLINKED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "LeaguePlayer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tournament" (
  "id" VARCHAR(191) NOT NULL,
  "leagueId" VARCHAR(191),
  "seasonId" VARCHAR(191),
  "eventId" VARCHAR(191),
  "createdById" VARCHAR(191) NOT NULL,
  "stageNumber" INTEGER,
  "name" VARCHAR(160) NOT NULL,
  "location" VARCHAR(160),
  "startsAt" TIMESTAMP(3) NOT NULL,
  "status" "TournamentStatus" NOT NULL DEFAULT 'DRAFT',
  "mode" "TournamentMode" NOT NULL DEFAULT 'MANUAL_RESULTS',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "Tournament_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TournamentCategoryEntry" (
  "id" VARCHAR(191) NOT NULL,
  "tournamentId" VARCHAR(191) NOT NULL,
  "categoryId" VARCHAR(191) NOT NULL,
  "status" "TournamentCategoryEntryStatus" NOT NULL DEFAULT 'ACTIVE',
  "pointSchemeSnapshot" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "TournamentCategoryEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TournamentResult" (
  "id" VARCHAR(191) NOT NULL,
  "tournamentCategoryEntryId" VARCHAR(191) NOT NULL,
  "leaguePlayerId" VARCHAR(191) NOT NULL,
  "partnerPlayerId" VARCHAR(191),
  "placement" INTEGER NOT NULL,
  "pointsAwarded" INTEGER NOT NULL,
  "isWalkover" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "TournamentResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "League_slug_key" ON "League"("slug");
CREATE INDEX "League_ownerId_idx" ON "League"("ownerId");
CREATE INDEX "League_visibility_idx" ON "League"("visibility");
CREATE INDEX "League_billingStatus_billingExpiresAt_idx" ON "League"("billingStatus", "billingExpiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "LeagueMember_leagueId_userId_key" ON "LeagueMember"("leagueId", "userId");
CREATE INDEX "LeagueMember_userId_idx" ON "LeagueMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "LeagueSeason_leagueId_name_key" ON "LeagueSeason"("leagueId", "name");
CREATE INDEX "LeagueSeason_leagueId_isActive_idx" ON "LeagueSeason"("leagueId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "LeagueCategory_seasonId_code_key" ON "LeagueCategory"("seasonId", "code");
CREATE INDEX "LeagueCategory_seasonId_displayOrder_idx" ON "LeagueCategory"("seasonId", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "LeaguePointScheme_leagueId_name_key" ON "LeaguePointScheme"("leagueId", "name");
CREATE INDEX "LeaguePointScheme_leagueId_isDefault_idx" ON "LeaguePointScheme"("leagueId", "isDefault");

-- CreateIndex
CREATE INDEX "LeaguePlayer_leagueId_normalizedName_idx" ON "LeaguePlayer"("leagueId", "normalizedName");
CREATE INDEX "LeaguePlayer_leagueId_userId_idx" ON "LeaguePlayer"("leagueId", "userId");

-- CreateIndex
CREATE INDEX "Tournament_leagueId_seasonId_stageNumber_idx" ON "Tournament"("leagueId", "seasonId", "stageNumber");
CREATE INDEX "Tournament_createdById_idx" ON "Tournament"("createdById");
CREATE INDEX "Tournament_eventId_idx" ON "Tournament"("eventId");

-- CreateIndex
CREATE UNIQUE INDEX "TournamentCategoryEntry_tournamentId_categoryId_key" ON "TournamentCategoryEntry"("tournamentId", "categoryId");
CREATE INDEX "TournamentCategoryEntry_categoryId_idx" ON "TournamentCategoryEntry"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "TournamentResult_tournamentCategoryEntryId_leaguePlayerId_key" ON "TournamentResult"("tournamentCategoryEntryId", "leaguePlayerId");
CREATE INDEX "TournamentResult_leaguePlayerId_idx" ON "TournamentResult"("leaguePlayerId");
CREATE INDEX "TournamentResult_partnerPlayerId_idx" ON "TournamentResult"("partnerPlayerId");
CREATE INDEX "TournamentResult_tournamentCategoryEntryId_partnerPlayerId_idx" ON "TournamentResult"("tournamentCategoryEntryId", "partnerPlayerId");

-- AddForeignKey
ALTER TABLE "League" ADD CONSTRAINT "League_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LeagueMember" ADD CONSTRAINT "LeagueMember_leagueId_fkey" FOREIGN KEY ("leagueId") REFERENCES "League"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeagueMember" ADD CONSTRAINT "LeagueMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeagueSeason" ADD CONSTRAINT "LeagueSeason_leagueId_fkey" FOREIGN KEY ("leagueId") REFERENCES "League"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeagueCategory" ADD CONSTRAINT "LeagueCategory_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "LeagueSeason"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeaguePointScheme" ADD CONSTRAINT "LeaguePointScheme_leagueId_fkey" FOREIGN KEY ("leagueId") REFERENCES "League"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeaguePlayer" ADD CONSTRAINT "LeaguePlayer_leagueId_fkey" FOREIGN KEY ("leagueId") REFERENCES "League"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeaguePlayer" ADD CONSTRAINT "LeaguePlayer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Tournament" ADD CONSTRAINT "Tournament_leagueId_fkey" FOREIGN KEY ("leagueId") REFERENCES "League"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Tournament" ADD CONSTRAINT "Tournament_seasonId_fkey" FOREIGN KEY ("seasonId") REFERENCES "LeagueSeason"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Tournament" ADD CONSTRAINT "Tournament_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Tournament" ADD CONSTRAINT "Tournament_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TournamentCategoryEntry" ADD CONSTRAINT "TournamentCategoryEntry_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TournamentCategoryEntry" ADD CONSTRAINT "TournamentCategoryEntry_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "LeagueCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TournamentResult" ADD CONSTRAINT "TournamentResult_tournamentCategoryEntryId_fkey" FOREIGN KEY ("tournamentCategoryEntryId") REFERENCES "TournamentCategoryEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TournamentResult" ADD CONSTRAINT "TournamentResult_leaguePlayerId_fkey" FOREIGN KEY ("leaguePlayerId") REFERENCES "LeaguePlayer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TournamentResult" ADD CONSTRAINT "TournamentResult_partnerPlayerId_fkey" FOREIGN KEY ("partnerPlayerId") REFERENCES "LeaguePlayer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
