-- Tells a concession notice apart from a corrigendum without loading the form's
-- answers. Existing rows are the original notices, so they default to
-- CONCESSION_NOTICE.
CREATE TYPE "ProcedurePublicationKind" AS ENUM ('CONCESSION_NOTICE', 'CORRIGENDUM');

ALTER TABLE "procedure_publication" ADD COLUMN "kind" "ProcedurePublicationKind" NOT NULL DEFAULT 'CONCESSION_NOTICE';

-- The publication a corrigendum amends (NULL on the notice itself). ON DELETE
-- RESTRICT stops a notice being deleted while a corrigendum still references it,
-- forcing the ordered cleanup on discard/apply-back.
ALTER TABLE "procedure_publication" ADD COLUMN "correctsPublicationId" UUID;

-- The published notice identity, stamped when the publication reaches Published:
-- BT-701 (the TED notice identifier) and the TED publication number. A corrigendum
-- reads them to reference the previous notice without re-parsing its XML.
ALTER TABLE "procedure_publication" ADD COLUMN "noticeIdentifier" TEXT;
ALTER TABLE "procedure_publication" ADD COLUMN "publicationNumber" TEXT;

ALTER TABLE "procedure_publication" ADD CONSTRAINT "procedure_publication_correctsPublicationId_fkey"
    FOREIGN KEY ("correctsPublicationId")
    REFERENCES "procedure_publication"("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
