-- AlterTable Profile
ALTER TABLE "Profile"
  ADD COLUMN "autoImportTournamentResults" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "showClubsOnProfile" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable ClubMember
ALTER TABLE "ClubMember"
  ADD COLUMN "showOnProfile" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable LeaguePlayer
ALTER TABLE "LeaguePlayer"
  ADD COLUMN "showOnProfile" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable TournamentParticipant
ALTER TABLE "TournamentParticipant"
  ADD COLUMN "linkStatus" "LeaguePlayerLinkStatus" NOT NULL DEFAULT 'UNLINKED',
  ADD COLUMN "showOnProfile" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "partnerLinkStatus" "LeaguePlayerLinkStatus" NOT NULL DEFAULT 'UNLINKED',
  ADD COLUMN "partnerShowOnProfile" BOOLEAN NOT NULL DEFAULT true;

-- CreateIndex
CREATE INDEX "TournamentParticipant_userId_linkStatus_idx" ON "TournamentParticipant"("userId", "linkStatus");
CREATE INDEX "TournamentParticipant_partnerUserId_partnerLinkStatus_idx" ON "TournamentParticipant"("partnerUserId", "partnerLinkStatus");

-- AddForeignKey
ALTER TABLE "TournamentParticipant"
  ADD CONSTRAINT "TournamentParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TournamentParticipant"
  ADD CONSTRAINT "TournamentParticipant_partnerUserId_fkey" FOREIGN KEY ("partnerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
