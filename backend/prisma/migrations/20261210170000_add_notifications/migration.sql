-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM (
  'LEAGUE_PLAYER_INVITE',
  'TOURNAMENT_PLAYER_INVITE',
  'TOURNAMENT_RESULT_LINKED',
  'CLUB_INVITE',
  'CLUB_JOIN_REQUEST',
  'CLUB_JOIN_APPROVED',
  'CLUB_JOIN_REJECTED',
  'CLUB_ANNOUNCEMENT',
  'NEW_FOLLOWER'
);

-- CreateEnum
CREATE TYPE "NotificationActionStatus" AS ENUM (
  'NONE',
  'PENDING',
  'ACCEPTED',
  'DECLINED',
  'EXPIRED'
);

-- CreateTable
CREATE TABLE "Notification" (
  "id" VARCHAR(191) NOT NULL,
  "userId" VARCHAR(191) NOT NULL,
  "actorUserId" VARCHAR(191),
  "type" "NotificationType" NOT NULL,
  "actionStatus" "NotificationActionStatus" NOT NULL DEFAULT 'NONE',
  "entityType" VARCHAR(60),
  "entityId" VARCHAR(191),
  "dedupeKey" VARCHAR(191),
  "payload" JSONB NOT NULL,
  "readAt" TIMESTAMP(3),
  "actedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Notification_userId_dedupeKey_key" ON "Notification"("userId", "dedupeKey");
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt" DESC);
CREATE INDEX "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");
CREATE INDEX "Notification_entityType_entityId_idx" ON "Notification"("entityType", "entityId");

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
