ALTER TABLE "procedure_publication"
ADD COLUMN "publishedAt" TIMESTAMPTZ
(3);

UPDATE "procedure_publication"
SET "publishedAt" = "updatedAt"
WHERE "status" = 'published' AND "publishedAt" IS NULL;
