-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "publishedAt" TIMESTAMP(3),
ADD COLUMN     "publishedEndAt" TIMESTAMP(3),
ADD COLUMN     "publishedStartAt" TIMESTAMP(3);
