ALTER TABLE "organization"
  RENAME COLUMN "logo" TO "logoImageUrl";

ALTER TABLE "organization"
  ADD COLUMN "logoDocumentId" UUID;

CREATE INDEX "organization_logoDocumentId_idx" ON "organization"("logoDocumentId");

ALTER TABLE "organization"
  ADD CONSTRAINT "organization_logoDocumentId_fkey" FOREIGN KEY ("logoDocumentId") REFERENCES "document"("id") ON DELETE SET NULL ON UPDATE CASCADE;
