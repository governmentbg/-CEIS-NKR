-- Source back-references recorded on the documents copied onto an amendment.
-- NULL on real/original rows; on an amendment copy each points back at the row
-- it was copied from (the original document and its active entry), so apply-back
-- can cheaply tell "update the referenced original" from "create the new one
-- added in the amendment". ON DELETE RESTRICT matches the module convention and
-- is safe: the source lives on the original, which is locked while an amendment
-- exists and never hard-deleted during the amendment's life; only the
-- referencing copy is deleted (on discard/apply-back). The UNIQUE index makes
-- each back-reference 1-to-1: an original is copied onto at most one amendment
-- (the one-amendment-per-procedure rule), so each source id appears at most once
-- while the many NULL originals coexist (Postgres allows multiple NULLs).

-- AlterTable
ALTER TABLE "procedure_document" ADD COLUMN "sourceProcedureDocumentId" UUID;

-- AlterTable
ALTER TABLE "procedure_document_entry" ADD COLUMN "sourceProcedureDocumentEntryId" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "procedure_document_sourceProcedureDocumentId_key" ON "procedure_document"("sourceProcedureDocumentId");

-- CreateIndex
CREATE UNIQUE INDEX "procedure_document_entry_sourceProcedureDocumentEntryId_key" ON "procedure_document_entry"("sourceProcedureDocumentEntryId");

-- AddForeignKey
ALTER TABLE "procedure_document" ADD CONSTRAINT "procedure_document_sourceProcedureDocumentId_fkey" FOREIGN KEY ("sourceProcedureDocumentId") REFERENCES "procedure_document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_document_entry" ADD CONSTRAINT "procedure_document_entry_sourceProcedureDocumentEntryId_fkey" FOREIGN KEY ("sourceProcedureDocumentEntryId") REFERENCES "procedure_document_entry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
