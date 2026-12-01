ALTER TABLE "user"
  RENAME COLUMN "image" TO "imageUrl";

ALTER TABLE "user"
  ADD COLUMN "imageDocumentId" UUID;

CREATE INDEX "user_imageDocumentId_idx" ON "user"("imageDocumentId");

ALTER TABLE "user"
  ADD CONSTRAINT "user_imageDocumentId_fkey" FOREIGN KEY ("imageDocumentId") REFERENCES "document"("id") ON DELETE SET NULL ON UPDATE CASCADE;
