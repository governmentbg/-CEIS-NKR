-- DropIndex
DROP INDEX "news_article_isPublic_publishedAt_idx";

-- CreateIndex
CREATE INDEX "news_article_isPublic_publishedAt_id_idx" ON "news_article"("isPublic", "publishedAt" DESC, "id" DESC);
