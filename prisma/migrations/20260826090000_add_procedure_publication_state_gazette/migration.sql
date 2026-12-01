-- AlterEnum
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'ConfirmProcedureGazettePublication';

-- AlterTable
ALTER TABLE "procedure_publication" ADD COLUMN     "stateGazetteIssueDate" DATE,
ADD COLUMN     "stateGazetteIssueNumber" TEXT;

-- A corrigendum is announced by the notice it corrects and never carries a
-- Държавен вестник issue of its own, so the two columns must stay empty on one.
-- Prisma cannot express a CHECK in the schema.
ALTER TABLE "procedure_publication"
    ADD CONSTRAINT "procedure_publication_state_gazette_check"
    CHECK (
        "kind" <> 'CORRIGENDUM'
        OR ("stateGazetteIssueNumber" IS NULL AND "stateGazetteIssueDate" IS NULL)
    );
