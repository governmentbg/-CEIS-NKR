-- AlterTable
ALTER TABLE "news_article" ADD COLUMN     "isDraft" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "news_article_isDraft_createdAt_idx" ON "news_article"("isDraft", "createdAt");
