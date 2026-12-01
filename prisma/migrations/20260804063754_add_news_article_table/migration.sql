-- CreateTable
CREATE TABLE "news_article" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "isPublic" BOOLEAN NOT NULL,
    "htmlContent" TEXT NOT NULL,
    "thumbnailImageUrl" TEXT,
    "thumbnailImageId" UUID,
    "publishedAt" TIMESTAMPTZ(3),
    "publishedByUserId" UUID,
    "lastEditedAt" TIMESTAMPTZ(3),
    "lastEditedByUserId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "news_article_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "news_article_thumbnailImageId_idx" ON "news_article"("thumbnailImageId");

-- AddForeignKey
ALTER TABLE "news_article" ADD CONSTRAINT "news_article_thumbnailImageId_fkey" FOREIGN KEY ("thumbnailImageId") REFERENCES "document"("id") ON DELETE SET NULL ON UPDATE CASCADE;
