-- AlterTable
ALTER TABLE "news_article"
ALTER COLUMN "lastEditedAt"
SET NOT NULL,
ALTER COLUMN "lastEditedByUserId"
SET NOT NULL;