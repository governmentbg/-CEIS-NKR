-- Enforce a single active entry per procedure document. Deactivated rows set
-- activeUntil, so historical versions accumulate freely. Prisma cannot express a
-- partial unique index in the schema, so it is created manually here.
CREATE UNIQUE INDEX "procedure_document_entry_active_key"
    ON "procedure_document_entry" ("procedureDocumentId")
    WHERE "activeUntil" IS NULL;
