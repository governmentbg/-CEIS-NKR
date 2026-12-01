-- DropIndex
DROP INDEX "procedure_publicationNumber_key";

-- CreateIndex
CREATE INDEX "procedure_publicationNumber_idx" ON "procedure"("publicationNumber");
