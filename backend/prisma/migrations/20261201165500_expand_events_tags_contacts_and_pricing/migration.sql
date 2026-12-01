-- Truncate any pre-existing event descriptions longer than 2000 characters safely
UPDATE "Event"
SET "description" = LEFT("description", 2000)
WHERE LENGTH("description") > 2000;

-- AlterTable: Event fields for external links, contacts, WhatsApp CTA, and 2000-char description
ALTER TABLE "Event"
  ALTER COLUMN "description" TYPE VARCHAR(2000),
  ADD COLUMN "externalUrl" VARCHAR(2048),
  ADD COLUMN "contactName" VARCHAR(120),
  ADD COLUMN "contactPhone" VARCHAR(40),
  ADD COLUMN "contactEmail" VARCHAR(255),
  ADD COLUMN "whatsappEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "whatsappDefaultMessage" VARCHAR(500);

-- CreateTable: EventTag
CREATE TABLE "EventTag" (
  "id" VARCHAR(191) NOT NULL,
  "slug" VARCHAR(64) NOT NULL,
  "labelEn" VARCHAR(80) NOT NULL,
  "labelPtBr" VARCHAR(80) NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "EventTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable: EventTagAssignment
CREATE TABLE "EventTagAssignment" (
  "eventId" VARCHAR(191) NOT NULL,
  "tagId" VARCHAR(191) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "EventTagAssignment_pkey" PRIMARY KEY ("eventId","tagId")
);

-- CreateIndex
CREATE INDEX "Event_status_startAt_endAt_idx" ON "Event"("status", "startAt", "endAt");

-- CreateIndex
CREATE UNIQUE INDEX "EventTag_slug_key" ON "EventTag"("slug");

-- CreateIndex
CREATE INDEX "EventTag_isActive_sortOrder_idx" ON "EventTag"("isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "EventTagAssignment_tagId_idx" ON "EventTagAssignment"("tagId");

-- AddForeignKey
ALTER TABLE "EventTagAssignment" ADD CONSTRAINT "EventTagAssignment_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventTagAssignment" ADD CONSTRAINT "EventTagAssignment_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "EventTag"("id") ON DELETE CASCADE ON UPDATE CASCADE;
