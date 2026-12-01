-- Actual publisher publication date recorded on the submission attempt, then
-- threaded into the Lot ID stamped when the procedure opens for submission.
ALTER TABLE "publication_form_submission" ADD COLUMN "publishedAt" TIMESTAMPTZ(3);

-- Official Lot ID stored on the procedure lot, stamped when it opens for
-- submission. Unique across the registry.
ALTER TABLE "procedure" ADD COLUMN "publicationNumber" TEXT;

CREATE UNIQUE INDEX "procedure_publicationNumber_key" ON "procedure"("publicationNumber");

-- Named monotonic counters backing the Lot ID sequence numbers — one row per lot
-- type (e.g. 'procedure'), shared registry-wide. Rows are created on demand by
-- the allocator (INSERT ... ON CONFLICT DO UPDATE ... RETURNING), so a counter
-- starts at 1. To continue the legacy registry numbering, seed it here before
-- go-live, e.g.:
--   INSERT INTO "publication_number_sequence" ("name", "value") VALUES ('procedure', 370);
CREATE TABLE "publication_number_sequence" (
    "name"  TEXT NOT NULL,
    "value" INTEGER NOT NULL,

    CONSTRAINT "publication_number_sequence_pkey" PRIMARY KEY ("name")
);
