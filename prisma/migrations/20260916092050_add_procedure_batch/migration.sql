-- CreateEnum
CREATE TYPE "ProcedureBatchStatus" AS ENUM ('OPEN', 'CLOSED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'AttachProcedureBatchClosingDocument';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'CloseProcedureBatch';

-- AlterTable
ALTER TABLE "procedure" ADD COLUMN     "batchId" UUID;

-- CreateTable
CREATE TABLE "procedure_batch" (
    "id" UUID NOT NULL,
    "publicationNumber" TEXT NOT NULL,
    "concedentOrganizationId" UUID NOT NULL,
    "status" "ProcedureBatchStatus" NOT NULL DEFAULT 'OPEN',
    "closingDocumentId" UUID,
    "closedOn" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "procedure_batch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "procedure_batch_publicationNumber_key" ON "procedure_batch"("publicationNumber");

-- CreateIndex
CREATE UNIQUE INDEX "procedure_batch_closingDocumentId_key" ON "procedure_batch"("closingDocumentId");

-- CreateIndex
CREATE INDEX "procedure_batch_concedentOrganizationId_idx" ON "procedure_batch"("concedentOrganizationId");

-- CreateIndex
CREATE INDEX "procedure_batchId_idx" ON "procedure"("batchId");

-- AddForeignKey
ALTER TABLE "procedure_batch" ADD CONSTRAINT "procedure_batch_closingDocumentId_fkey" FOREIGN KEY ("closingDocumentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_batch" ADD CONSTRAINT "procedure_batch_concedentOrganizationId_fkey" FOREIGN KEY ("concedentOrganizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure" ADD CONSTRAINT "procedure_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "procedure_batch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill: every registry file number already issued becomes one OPEN batch,
-- and every procedure carrying that number — repeats included — is linked to it.
-- See docs/adr/0019-procedure-batch.md.

-- Every number must belong to exactly one original procedure and one concedent;
-- a shared number would fold two files into one batch.
DO $$
DECLARE "ambiguousCount" integer;
BEGIN
    SELECT count(*) INTO "ambiguousCount" FROM (
        SELECT "publicationNumber"
        FROM "procedure"
        WHERE "publicationNumber" IS NOT NULL
        GROUP BY "publicationNumber"
        HAVING count(DISTINCT "concedentOrganizationId") > 1
            OR count(*) FILTER (WHERE "repeatOfProcedureId" IS NULL) <> 1
    ) AS "ambiguous";
    IF "ambiguousCount" > 0 THEN
        RAISE EXCEPTION 'Backfill aborted: % publication number(s) are shared across concedents or have no single original procedure.', "ambiguousCount";
    END IF;
END $$;

-- One OPEN batch per number, stamped with the original procedure's author;
-- createdAt/updatedAt default to the migration time, which is when the row
-- came to exist.
INSERT INTO "procedure_batch"
    ("id", "publicationNumber", "concedentOrganizationId", "status", "createdByUserId", "updatedByUserId")
SELECT gen_random_uuid(), "p"."publicationNumber", "p"."concedentOrganizationId", 'OPEN',
       "p"."createdByUserId", "p"."createdByUserId"
FROM "procedure" AS "p"
WHERE "p"."publicationNumber" IS NOT NULL
  AND "p"."repeatOfProcedureId" IS NULL
  AND NOT EXISTS (SELECT 1 FROM "procedure_batch" AS "b" WHERE "b"."publicationNumber" = "p"."publicationNumber");

-- Link every procedure that carries the number, repeats included.
UPDATE "procedure" AS "p"
SET "batchId" = "b"."id"
FROM "procedure_batch" AS "b"
WHERE "b"."publicationNumber" = "p"."publicationNumber"
  AND "p"."batchId" IS NULL;

DO $$
DECLARE "unlinkedCount" integer;
BEGIN
    SELECT count(*) INTO "unlinkedCount"
    FROM "procedure"
    WHERE "publicationNumber" IS NOT NULL AND "batchId" IS NULL;
    IF "unlinkedCount" > 0 THEN
        RAISE EXCEPTION 'Backfill incomplete: % procedure(s) with a publication number have no batch.', "unlinkedCount";
    END IF;
END $$;

-- At most one procedure per batch that has not ended: a repeat is created only
-- as its source terminates, and this is the one sentence of the design the
-- database can hold on its own. NULL batch ids never collide.
CREATE UNIQUE INDEX "procedure_one_live_procedure_per_batch"
    ON "procedure"("batchId")
    WHERE "status" NOT IN ('COMPLETED', 'TERMINATED');

-- Prisma cannot express a CHECK in the schema.
ALTER TABLE "procedure_batch"
    ADD CONSTRAINT "procedure_batch_closed_on_check"
    CHECK (("status" = 'CLOSED') = ("closedOn" IS NOT NULL));

ALTER TABLE "procedure_batch"
    ADD CONSTRAINT "procedure_batch_closing_document_check"
    CHECK ("status" <> 'CLOSED' OR "closingDocumentId" IS NOT NULL);
