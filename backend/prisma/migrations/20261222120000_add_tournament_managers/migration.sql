CREATE TABLE "TournamentManager" (
    "tournamentId" VARCHAR(191) NOT NULL,
    "userId" VARCHAR(191) NOT NULL,
    "grantedById" VARCHAR(191) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TournamentManager_pkey" PRIMARY KEY ("tournamentId", "userId")
);

CREATE INDEX "TournamentManager_userId_idx" ON "TournamentManager"("userId");
ALTER TABLE "TournamentManager" ADD CONSTRAINT "TournamentManager_tournamentId_fkey"
    FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TournamentManager" ADD CONSTRAINT "TournamentManager_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TournamentManager" ADD CONSTRAINT "TournamentManager_grantedById_fkey"
    FOREIGN KEY ("grantedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
