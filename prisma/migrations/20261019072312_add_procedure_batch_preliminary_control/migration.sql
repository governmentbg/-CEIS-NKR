-- CreateEnum
CREATE TYPE "ProcedureBatchPreliminaryControlDocumentType" AS ENUM ('OPINION', 'RECOMMENDATIONS_REPORT');

-- CreateEnum
CREATE TYPE "ProcedureBatchPreliminaryControlDocumentStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

-- AlterEnum
ALTER TYPE "ApplicationLogModuleType" ADD VALUE 'ProcedureBatchPreliminaryControl';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'CreateProcedureBatchPreliminaryControl';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'RenameProcedureBatchPreliminaryControl';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'DeleteProcedureBatchPreliminaryControl';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'GenerateProcedureBatchPreliminaryControlDocument';

-- CreateTable
CREATE TABLE "procedure_batch_preliminary_control" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "procedure_batch_preliminary_control_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "procedure_batch_preliminary_control_document" (
    "id" UUID NOT NULL,
    "controlId" UUID NOT NULL,
    "type" "ProcedureBatchPreliminaryControlDocumentType" NOT NULL,
    "status" "ProcedureBatchPreliminaryControlDocumentStatus" NOT NULL DEFAULT 'ACTIVE',
    "versionNumber" INTEGER NOT NULL,
    "htmlContent" TEXT NOT NULL,
    "documentId" UUID,
    "generatedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "procedure_batch_preliminary_control_document_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "procedure_batch_preliminary_control_createdAt_idx" ON "procedure_batch_preliminary_control"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "procedure_batch_preliminary_control_document_documentId_key" ON "procedure_batch_preliminary_control_document"("documentId");

-- CreateIndex
CREATE INDEX "procedure_batch_preliminary_control_document_controlId_idx" ON "procedure_batch_preliminary_control_document"("controlId");

-- CreateIndex
CREATE UNIQUE INDEX "procedure_batch_preliminary_control_document_controlId_type_key" ON "procedure_batch_preliminary_control_document"("controlId", "type", "versionNumber");

-- AddForeignKey
ALTER TABLE "procedure_batch_preliminary_control_document" ADD CONSTRAINT "procedure_batch_preliminary_control_document_controlId_fkey" FOREIGN KEY ("controlId") REFERENCES "procedure_batch_preliminary_control"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_batch_preliminary_control_document" ADD CONSTRAINT "procedure_batch_preliminary_control_document_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- At most one ACTIVE version per control and document type. Prisma cannot
-- express a WHERE-filtered unique index, so this is written by hand; a later
-- `prisma migrate dev` may emit a DROP INDEX for it, which must be removed.
CREATE UNIQUE INDEX "procedure_batch_preliminary_control_document_one_active"
    ON "procedure_batch_preliminary_control_document" ("controlId", "type")
    WHERE "status" = 'ACTIVE';

-- A PDF and its generation time are set together, and an archived version
-- always has its PDF, so every version in the history stays downloadable.
-- Prisma cannot express a CHECK, so these are written by hand.
ALTER TABLE "procedure_batch_preliminary_control_document"
    ADD CONSTRAINT "procedure_batch_preliminary_control_document_generated_check"
        CHECK (("documentId" IS NULL) = ("generatedAt" IS NULL)),
    ADD CONSTRAINT "procedure_batch_preliminary_control_document_archived_check"
        CHECK ("status" = 'ACTIVE' OR "documentId" IS NOT NULL);
