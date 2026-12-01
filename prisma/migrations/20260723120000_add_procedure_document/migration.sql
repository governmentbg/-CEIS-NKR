-- CreateEnum
CREATE TYPE "ProcedureDocumentType" AS ENUM ('CONCESSION_DOCUMENTATION', 'DOCUMENTATION_ANNEXES', 'AMENDED_DOCUMENTATION', 'AMENDED_DOCUMENTATION_ANNEXES', 'CONCESSION_JUSTIFICATION', 'CLARIFICATIONS_AND_INFO', 'SUBMITTED_COMPLAINTS', 'COMPLAINT_DECISIONS', 'PROCEDURE_REPORT', 'OTHER');

-- CreateEnum
CREATE TYPE "ProcedureDocumentStatus" AS ENUM ('ACTIVE', 'DELETED');

-- CreateTable
CREATE TABLE "procedure_document" (
    "id" UUID NOT NULL,
    "procedureId" UUID NOT NULL,
    "type" "ProcedureDocumentType" NOT NULL,
    "description" TEXT NOT NULL,
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "status" "ProcedureDocumentStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "procedure_document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "procedure_document_entry" (
    "id" UUID NOT NULL,
    "procedureDocumentId" UUID NOT NULL,
    "documentId" UUID NOT NULL,
    "activeUntil" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "procedure_document_entry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "procedure_document_procedureId_idx" ON "procedure_document"("procedureId");

-- CreateIndex
CREATE INDEX "procedure_document_entry_procedureDocumentId_idx" ON "procedure_document_entry"("procedureDocumentId");

-- AddForeignKey
ALTER TABLE "procedure_document" ADD CONSTRAINT "procedure_document_procedureId_fkey" FOREIGN KEY ("procedureId") REFERENCES "procedure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_document_entry" ADD CONSTRAINT "procedure_document_entry_procedureDocumentId_fkey" FOREIGN KEY ("procedureDocumentId") REFERENCES "procedure_document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_document_entry" ADD CONSTRAINT "procedure_document_entry_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
