-- CreateEnum
CREATE TYPE "LeaguePlayerInviteStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED');

-- CreateTable
CREATE TABLE "LeaguePlayerInvite" (
  "id" VARCHAR(191) NOT NULL,
  "leaguePlayerId" VARCHAR(191) NOT NULL,
  "invitedUserId" VARCHAR(191) NOT NULL,
  "invitedByUserId" VARCHAR(191) NOT NULL,
  "status" "LeaguePlayerInviteStatus" NOT NULL DEFAULT 'PENDING',
  "respondedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "LeaguePlayerInvite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LeaguePlayerInvite_invitedUserId_status_createdAt_idx" ON "LeaguePlayerInvite"("invitedUserId", "status", "createdAt");
CREATE INDEX "LeaguePlayerInvite_leaguePlayerId_status_idx" ON "LeaguePlayerInvite"("leaguePlayerId", "status");

-- Enforce at most one ACCEPTED canonical player per user per league
CREATE UNIQUE INDEX "LeaguePlayer_leagueId_userId_accepted_key"
ON "LeaguePlayer" ("leagueId", "userId")
WHERE "linkStatus" = 'ACCEPTED' AND "userId" IS NOT NULL;

-- AddForeignKey
ALTER TABLE "LeaguePlayerInvite" ADD CONSTRAINT "LeaguePlayerInvite_leaguePlayerId_fkey" FOREIGN KEY ("leaguePlayerId") REFERENCES "LeaguePlayer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeaguePlayerInvite" ADD CONSTRAINT "LeaguePlayerInvite_invitedUserId_fkey" FOREIGN KEY ("invitedUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeaguePlayerInvite" ADD CONSTRAINT "LeaguePlayerInvite_invitedByUserId_fkey" FOREIGN KEY ("invitedByUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
