ALTER TABLE "TournamentMatch"
    ADD COLUMN "umpireUserId" VARCHAR(191),
    ADD COLUMN "scoringRevision" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX "TournamentMatch_umpireUserId_idx" ON "TournamentMatch"("umpireUserId");
ALTER TABLE "TournamentMatch" ADD CONSTRAINT "TournamentMatch_umpireUserId_fkey"
    FOREIGN KEY ("umpireUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
