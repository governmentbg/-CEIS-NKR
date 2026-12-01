-- AlterTable
ALTER TABLE "procedure_batch" ADD COLUMN     "isMigrated" BOOLEAN NOT NULL DEFAULT false;

-- The previous registry recorded neither when a procedure ended nor when its
-- file was closed or by which document, and none of these can be derived
-- without fabricating a legal fact. A procedure migrated as completed or
-- terminated and a file migrated as closed therefore carry none; the
-- completion, termination and file-closing use cases still require them for
-- every record they close. See
-- docs/adr/migration/migration-0006-legacy-procedures-migration.md.
ALTER TABLE "procedure" DROP CONSTRAINT "procedure_finished_at_check";

ALTER TABLE "procedure" ADD CONSTRAINT "procedure_finished_at_check" CHECK (
    (("status" IN ('COMPLETED', 'TERMINATED')) = ("finishedAt" IS NOT NULL))
    OR ("isMigrated" AND "status" IN ('COMPLETED', 'TERMINATED'))
);

ALTER TABLE "procedure_batch" DROP CONSTRAINT "procedure_batch_closed_on_check";

ALTER TABLE "procedure_batch" ADD CONSTRAINT "procedure_batch_closed_on_check" CHECK (
    (("status" = 'CLOSED') = ("closedOn" IS NOT NULL))
    OR ("isMigrated" AND "status" = 'CLOSED')
);

ALTER TABLE "procedure_batch" DROP CONSTRAINT "procedure_batch_closing_document_check";

ALTER TABLE "procedure_batch" ADD CONSTRAINT "procedure_batch_closing_document_check" CHECK (
    "status" <> 'CLOSED' OR "closingDocumentId" IS NOT NULL OR "isMigrated"
);
