-- CreateEnum
CREATE TYPE "AnnouncementVisibility" AS ENUM ('MEMBERS_ONLY', 'PUBLIC');

-- AlterTable
ALTER TABLE "ClubAnnouncement"
  ADD COLUMN "imageUrl" VARCHAR(500),
  ADD COLUMN "visibility" "AnnouncementVisibility" NOT NULL DEFAULT 'MEMBERS_ONLY';

-- CreateIndex
CREATE INDEX "ClubAnnouncement_clubId_status_isPinned_createdAt_idx"
  ON "ClubAnnouncement"("clubId", "status", "isPinned", "createdAt");
