-- CreateTable
CREATE TABLE "Image" (
    "id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "isCover" BOOLEAN NOT NULL DEFAULT false,
    "eventId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Image_pkey" PRIMARY KEY ("id")
);

-- Migrate existing Event.imageUrl data into Image table as cover images
INSERT INTO "Image" ("id", "url", "isCover", "eventId", "createdAt", "updatedAt")
SELECT
    'img_' || "id",
    "imageUrl",
    true,
    "id",
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "Event"
WHERE "imageUrl" IS NOT NULL AND "imageUrl" <> '';

-- AlterTable
ALTER TABLE "Event" DROP COLUMN IF EXISTS "imageUrl";

-- AddForeignKey
ALTER TABLE "Image" ADD CONSTRAINT "Image_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
