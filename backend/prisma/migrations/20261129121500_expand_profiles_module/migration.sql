-- CreateEnum
CREATE TYPE "ProfileVisibility" AS ENUM ('PUBLIC', 'CLUB_MATES');

-- CreateEnum
CREATE TYPE "GripStyle" AS ENUM ('SHAKEHAND', 'PENHOLD_CHINESE', 'PENHOLD_JAPANESE');

-- CreateEnum
CREATE TYPE "DominantHand" AS ENUM ('RIGHT', 'LEFT', 'AMBIDEXTROUS');

-- CreateEnum
CREATE TYPE "PlayStyle" AS ENUM ('OFFENSIVE', 'ALLROUND', 'DEFENSIVE');

-- CreateEnum
CREATE TYPE "RatingSystem" AS ENUM ('CBTM', 'ITTF', 'RATINGS_CENTRAL', 'USATT', 'TTR', 'OTHER');

-- CreateEnum
CREATE TYPE "ResultPlacement" AS ENUM ('CHAMPION', 'FINALIST', 'THIRD_PLACE', 'SEMIFINALIST', 'QUARTERFINALIST', 'ROUND_OF_16', 'PARTICIPANT');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "avatarUrl" VARCHAR(2048),
ADD COLUMN     "firstName" VARCHAR(120),
ADD COLUMN     "fullName" VARCHAR(240),
ADD COLUMN     "lastName" VARCHAR(120);

-- AlterTable
ALTER TABLE "Profile" ADD COLUMN     "category" VARCHAR(80),
ADD COLUMN     "completionRewardGrantedAt" TIMESTAMP(3),
ADD COLUMN     "dominantHand" "DominantHand",
ADD COLUMN     "gripStyle" "GripStyle",
ADD COLUMN     "hasNoRating" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "playStyle" "PlayStyle",
ADD COLUMN     "visibility" "ProfileVisibility" NOT NULL DEFAULT 'PUBLIC';

-- CreateTable
CREATE TABLE "ProfileRating" (
    "id" VARCHAR(191) NOT NULL,
    "profileId" VARCHAR(191) NOT NULL,
    "system" "RatingSystem" NOT NULL,
    "customSystemName" VARCHAR(60),
    "points" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProfileRating_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProfileResult" (
    "id" VARCHAR(191) NOT NULL,
    "profileId" VARCHAR(191) NOT NULL,
    "placement" "ResultPlacement" NOT NULL,
    "tournamentName" VARCHAR(160) NOT NULL,
    "category" VARCHAR(80),
    "year" INTEGER NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProfileResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "User_fullName_idx" ON "User"("fullName");

-- CreateIndex
CREATE INDEX "Profile_visibility_status_idx" ON "Profile"("visibility", "status");

-- CreateIndex
CREATE INDEX "ProfileRating_profileId_idx" ON "ProfileRating"("profileId");

-- CreateIndex
CREATE INDEX "ProfileResult_profileId_idx" ON "ProfileResult"("profileId");

-- AddForeignKey
ALTER TABLE "ProfileRating" ADD CONSTRAINT "ProfileRating_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProfileResult" ADD CONSTRAINT "ProfileResult_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
