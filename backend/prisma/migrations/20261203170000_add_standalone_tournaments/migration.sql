-- AlterTable
ALTER TABLE "Tournament"
ADD COLUMN "description" VARCHAR(2000),
ADD COLUMN "visibility" "LeagueVisibility" NOT NULL DEFAULT 'PUBLIC';

-- CreateIndex
CREATE INDEX "Tournament_leagueId_visibility_startsAt_idx" ON "Tournament"("leagueId", "visibility", "startsAt");

-- AlterTable
ALTER TABLE "TournamentCategoryEntry"
ADD COLUMN "customCategoryName" VARCHAR(120),
ADD COLUMN "customCategoryCode" VARCHAR(40),
ADD COLUMN "matchFormat" "MatchFormat" NOT NULL DEFAULT 'SINGLES',
ADD COLUMN "displayOrder" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "categoryId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "TournamentParticipant"
ADD COLUMN "guestDisplayName" VARCHAR(120),
ADD COLUMN "guestClubName" VARCHAR(120),
ADD COLUMN "userId" VARCHAR(191),
ADD COLUMN "partnerGuestDisplayName" VARCHAR(120),
ADD COLUMN "partnerGuestClubName" VARCHAR(120),
ADD COLUMN "partnerUserId" VARCHAR(191),
ALTER COLUMN "leaguePlayerId" DROP NOT NULL;
