-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'PublishProcedureWithoutGazetteIssue';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'RecordProcedureGazetteIssue';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'PublishConcessionWithoutGazetteIssue';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'RecordConcessionGazetteIssue';

-- AlterTable
ALTER TABLE "concession_publication" ADD COLUMN     "stateGazetteIssueDeferredAt" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "procedure_publication" ADD COLUMN     "stateGazetteIssueDeferredAt" TIMESTAMPTZ(3);
