-- CreateIndex
CREATE INDEX "news_article_isPublic_publishedAt_idx" ON "news_article"("isPublic", "publishedAt");
