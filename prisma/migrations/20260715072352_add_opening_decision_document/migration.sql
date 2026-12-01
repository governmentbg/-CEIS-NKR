-- CreateEnum
CREATE TYPE "OpeningDecisionDocumentType" AS ENUM ('PRELIMINARY_CONTROL', 'COUNCIL_APPROVAL', 'CONCEDENT_SIGNATURE');

-- CreateEnum
CREATE TYPE "OpeningDecisionDocumentStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

-- CreateTable
CREATE TABLE "opening_decision_document" (
    "id" UUID NOT NULL,
    "openingDecisionId" UUID NOT NULL,
    "type" "OpeningDecisionDocumentType" NOT NULL,
    "status" "OpeningDecisionDocumentStatus" NOT NULL DEFAULT 'ACTIVE',
    "documentId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "opening_decision_document_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "opening_decision_document_openingDecisionId_idx" ON "opening_decision_document"("openingDecisionId");

-- Enforce a single ACTIVE document per (opening decision, type). Archived rows are
-- exempt, so historical versions accumulate freely. Prisma cannot express a partial
-- unique index in the schema, so it is created manually here (see docs/adr).
CREATE UNIQUE INDEX "opening_decision_document_active_type_key"
    ON "opening_decision_document" ("openingDecisionId", "type")
    WHERE "status" = 'ACTIVE';

-- AddForeignKey
ALTER TABLE "opening_decision_document" ADD CONSTRAINT "opening_decision_document_openingDecisionId_fkey" FOREIGN KEY ("openingDecisionId") REFERENCES "opening_decision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opening_decision_document" ADD CONSTRAINT "opening_decision_document_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
