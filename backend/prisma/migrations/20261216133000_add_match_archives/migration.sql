-- CreateTable
CREATE TABLE "MatchArchive" (
    "id" VARCHAR(191) NOT NULL,
    "matchId" VARCHAR(191) NOT NULL,
    "userId" VARCHAR(191) NOT NULL,
    "archivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MatchArchive_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MatchArchive_userId_archivedAt_idx" ON "MatchArchive"("userId", "archivedAt");

-- CreateIndex
CREATE INDEX "MatchArchive_matchId_idx" ON "MatchArchive"("matchId");

-- CreateIndex
CREATE UNIQUE INDEX "MatchArchive_matchId_userId_key" ON "MatchArchive"("matchId", "userId");

-- AddForeignKey
ALTER TABLE "MatchArchive" ADD CONSTRAINT "MatchArchive_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchArchive" ADD CONSTRAINT "MatchArchive_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
