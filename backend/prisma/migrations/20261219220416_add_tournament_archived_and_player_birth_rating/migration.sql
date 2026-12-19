-- AlterEnum
ALTER TYPE "TournamentStatus" ADD VALUE 'ARCHIVED';

-- AlterTable
ALTER TABLE "LeaguePlayer" ADD COLUMN     "birthDate" DATE,
ADD COLUMN     "rating" INTEGER;
