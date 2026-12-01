-- AlterEnum
ALTER TYPE "ApplicationLogModuleType" ADD VALUE 'Concession';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'CreateConcessionAmendment';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'DiscardConcessionAmendment';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'SubmitConcessionAmendmentForPublication';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'ApplyConcessionAmendment';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ConcessionDocumentType" ADD VALUE 'AMENDMENT_AGREEMENT';
ALTER TYPE "ConcessionDocumentType" ADD VALUE 'AMENDMENT_AGREEMENT_ANNEX';
ALTER TYPE "ConcessionDocumentType" ADD VALUE 'AMENDMENT_DIRECTORATE_OPINION';
ALTER TYPE "ConcessionDocumentType" ADD VALUE 'AMENDMENT_RECOMMENDATIONS_REPORT';
ALTER TYPE "ConcessionDocumentType" ADD VALUE 'AMENDMENT_DECISION';

-- AlterEnum
ALTER TYPE "ConcessionPublicationKind" ADD VALUE 'AMENDMENT_NOTICE';

-- AlterTable
ALTER TABLE "concession" ADD COLUMN     "amendmentOfConcessionId" UUID;

-- AlterTable
ALTER TABLE "concession_document" ADD COLUMN     "sourceConcessionDocumentId" UUID;

-- AlterTable
ALTER TABLE "concession_document_entry" ADD COLUMN     "sourceConcessionDocumentEntryId" UUID;

-- AlterTable
ALTER TABLE "concession_publication" ADD COLUMN     "correctsPublicationId" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "concession_amendmentOfConcessionId_key" ON "concession"("amendmentOfConcessionId");

-- CreateIndex
CREATE UNIQUE INDEX "concession_document_sourceConcessionDocumentId_key" ON "concession_document"("sourceConcessionDocumentId");

-- CreateIndex
CREATE UNIQUE INDEX "concession_document_entry_sourceConcessionDocumentEntryId_key" ON "concession_document_entry"("sourceConcessionDocumentEntryId");

-- AddForeignKey
ALTER TABLE "concession_document" ADD CONSTRAINT "concession_document_sourceConcessionDocumentId_fkey" FOREIGN KEY ("sourceConcessionDocumentId") REFERENCES "concession_document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_document_entry" ADD CONSTRAINT "concession_document_entry_sourceConcessionDocumentEntryId_fkey" FOREIGN KEY ("sourceConcessionDocumentEntryId") REFERENCES "concession_document_entry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_publication" ADD CONSTRAINT "concession_publication_correctsPublicationId_fkey" FOREIGN KEY ("correctsPublicationId") REFERENCES "concession_publication"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession" ADD CONSTRAINT "concession_amendmentOfConcessionId_fkey" FOREIGN KEY ("amendmentOfConcessionId") REFERENCES "concession"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Recreates the origin invariant so an amendment is exempt from it and provably
-- carries no procedure of its own: a faithful copy of a ЗК concession would
-- violate the `@unique` procedureId, and leaving the column null keeps every
-- procedureId query free of an amendment filter. The threshold half stays
-- universal, because the publication form key routes on it.
-- Prisma cannot express a CHECK in the schema.
ALTER TABLE "concession" DROP CONSTRAINT "concession_law_origin_check";

ALTER TABLE "concession" ADD CONSTRAINT "concession_law_origin_check" CHECK (
    CASE WHEN "amendmentOfConcessionId" IS NULL
         THEN ("law" = 'ZK') = ("procedureId" IS NOT NULL)
         ELSE "procedureId" IS NULL
    END
    AND ("law" = 'ZK') = ("isAboveEuropeanThreshold" IS NOT NULL)
);
