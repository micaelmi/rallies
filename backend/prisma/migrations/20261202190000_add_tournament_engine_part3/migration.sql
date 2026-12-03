-- CreateEnum
CREATE TYPE "TournamentFormat" AS ENUM ('ROUND_ROBIN_ONLY', 'SINGLE_ELIMINATION', 'GROUPS_AND_KNOCKOUT');

-- CreateEnum
CREATE TYPE "TournamentSeedingMode" AS ENUM ('RANDOM', 'SEEDED_SNAKE');

-- CreateEnum
CREATE TYPE "TournamentEngineStatus" AS ENUM ('SETUP', 'GROUPS_IN_PROGRESS', 'KNOCKOUT_IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "TournamentMatchStageType" AS ENUM ('GROUP', 'KNOCKOUT', 'THIRD_PLACE');

-- CreateEnum
CREATE TYPE "TournamentMatchStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'WALKOVER', 'BYE');

-- AlterTable
ALTER TABLE "TournamentCategoryEntry"
  ADD COLUMN "format" "TournamentFormat",
  ADD COLUMN "seedingMode" "TournamentSeedingMode" NOT NULL DEFAULT 'SEEDED_SNAKE',
  ADD COLUMN "hasThirdPlaceMatch" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "playersPerGroup" INTEGER,
  ADD COLUMN "advancingPerGroup" INTEGER,
  ADD COLUMN "stageSetRules" JSONB,
  ADD COLUMN "engineStatus" "TournamentEngineStatus" NOT NULL DEFAULT 'SETUP',
  ADD COLUMN "publishedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "TournamentGroup" (
  "id" VARCHAR(191) NOT NULL,
  "tournamentCategoryEntryId" VARCHAR(191) NOT NULL,
  "name" VARCHAR(60) NOT NULL,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "TournamentGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TournamentParticipant" (
  "id" VARCHAR(191) NOT NULL,
  "tournamentCategoryEntryId" VARCHAR(191) NOT NULL,
  "leaguePlayerId" VARCHAR(191) NOT NULL,
  "partnerPlayerId" VARCHAR(191),
  "seedNumber" INTEGER,
  "groupId" VARCHAR(191),
  "manualTiebreakOrder" INTEGER,
  "finalPlacement" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "TournamentParticipant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TournamentMatch" (
  "id" VARCHAR(191) NOT NULL,
  "tournamentCategoryEntryId" VARCHAR(191) NOT NULL,
  "stageType" "TournamentMatchStageType" NOT NULL,
  "roundNumber" INTEGER NOT NULL,
  "matchOrder" INTEGER NOT NULL,
  "groupId" VARCHAR(191),
  "player1Id" VARCHAR(191),
  "player2Id" VARCHAR(191),
  "winnerId" VARCHAR(191),
  "bestOfSets" INTEGER NOT NULL DEFAULT 5,
  "player1SetsWon" INTEGER NOT NULL DEFAULT 0,
  "player2SetsWon" INTEGER NOT NULL DEFAULT 0,
  "setScores" JSONB,
  "status" "TournamentMatchStatus" NOT NULL DEFAULT 'PENDING',
  "nextMatchId" VARCHAR(191),
  "nextMatchSlot" INTEGER,
  "loserNextMatchId" VARCHAR(191),
  "loserNextMatchSlot" INTEGER,
  "scoreboardSessionId" VARCHAR(191),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "TournamentMatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TournamentGroup_tournamentCategoryEntryId_name_key" ON "TournamentGroup"("tournamentCategoryEntryId", "name");
CREATE INDEX "TournamentGroup_tournamentCategoryEntryId_displayOrder_idx" ON "TournamentGroup"("tournamentCategoryEntryId", "displayOrder");

CREATE UNIQUE INDEX "TournamentParticipant_tournamentCategoryEntryId_leaguePlayerId_key" ON "TournamentParticipant"("tournamentCategoryEntryId", "leaguePlayerId");
CREATE INDEX "TournamentParticipant_tournamentCategoryEntryId_groupId_idx" ON "TournamentParticipant"("tournamentCategoryEntryId", "groupId");
CREATE INDEX "TournamentParticipant_leaguePlayerId_idx" ON "TournamentParticipant"("leaguePlayerId");
CREATE INDEX "TournamentParticipant_partnerPlayerId_idx" ON "TournamentParticipant"("partnerPlayerId");

CREATE INDEX "TournamentMatch_tournamentCategoryEntryId_stageType_roundNumber_matchOrder_idx" ON "TournamentMatch"("tournamentCategoryEntryId", "stageType", "roundNumber", "matchOrder");
CREATE INDEX "TournamentMatch_groupId_idx" ON "TournamentMatch"("groupId");
CREATE INDEX "TournamentMatch_scoreboardSessionId_idx" ON "TournamentMatch"("scoreboardSessionId");

-- AddForeignKey
ALTER TABLE "TournamentGroup" ADD CONSTRAINT "TournamentGroup_tournamentCategoryEntryId_fkey" FOREIGN KEY ("tournamentCategoryEntryId") REFERENCES "TournamentCategoryEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TournamentParticipant" ADD CONSTRAINT "TournamentParticipant_tournamentCategoryEntryId_fkey" FOREIGN KEY ("tournamentCategoryEntryId") REFERENCES "TournamentCategoryEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TournamentParticipant" ADD CONSTRAINT "TournamentParticipant_leaguePlayerId_fkey" FOREIGN KEY ("leaguePlayerId") REFERENCES "LeaguePlayer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TournamentParticipant" ADD CONSTRAINT "TournamentParticipant_partnerPlayerId_fkey" FOREIGN KEY ("partnerPlayerId") REFERENCES "LeaguePlayer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TournamentParticipant" ADD CONSTRAINT "TournamentParticipant_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "TournamentGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "TournamentMatch" ADD CONSTRAINT "TournamentMatch_tournamentCategoryEntryId_fkey" FOREIGN KEY ("tournamentCategoryEntryId") REFERENCES "TournamentCategoryEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TournamentMatch" ADD CONSTRAINT "TournamentMatch_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "TournamentGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TournamentMatch" ADD CONSTRAINT "TournamentMatch_player1Id_fkey" FOREIGN KEY ("player1Id") REFERENCES "TournamentParticipant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TournamentMatch" ADD CONSTRAINT "TournamentMatch_player2Id_fkey" FOREIGN KEY ("player2Id") REFERENCES "TournamentParticipant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TournamentMatch" ADD CONSTRAINT "TournamentMatch_winnerId_fkey" FOREIGN KEY ("winnerId") REFERENCES "TournamentParticipant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TournamentMatch" ADD CONSTRAINT "TournamentMatch_nextMatchId_fkey" FOREIGN KEY ("nextMatchId") REFERENCES "TournamentMatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TournamentMatch" ADD CONSTRAINT "TournamentMatch_loserNextMatchId_fkey" FOREIGN KEY ("loserNextMatchId") REFERENCES "TournamentMatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;
