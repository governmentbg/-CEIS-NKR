-- Client feedback on procedure complaints (docs/adr/0018): several complaints may
-- be live at once, the subject list is replaced, the receipt PDF becomes a
-- collection of accompanying documents, and section IV records whether a
-- suspension was requested. Data moves precede every destructive step.

-- 1. Map the removed subjects onto the surviving ones before the enum swap: the
--    four removed options become OPENING_DECISION and OTHER becomes
--    OTHER_CONCEDENT_DECISION, deduplicated while keeping each value's first
--    position. The replacement value has to exist on the old type for the
--    rewrite to store it; the generated swap below replaces the type anyway.
ALTER TYPE "ComplaintSubject" ADD VALUE IF NOT EXISTS 'OTHER_CONCEDENT_DECISION';

UPDATE "procedure_complaint" AS "c"
SET "complaintSubject" = "mapped"."subjects"
FROM (
    SELECT
        "first"."id",
        array_agg("first"."subject"::"ComplaintSubject" ORDER BY "first"."position") AS "subjects"
    FROM (
        SELECT
            "renamed"."id",
            "renamed"."subject",
            min("renamed"."position") AS "position"
        FROM (
            SELECT
                "pc"."id",
                CASE "s"."value"
                    WHEN 'NOTICE' THEN 'OPENING_DECISION'
                    WHEN 'DOCUMENTATION' THEN 'OPENING_DECISION'
                    WHEN 'CONDITIONS' THEN 'OPENING_DECISION'
                    WHEN 'CRITERIA' THEN 'OPENING_DECISION'
                    WHEN 'OTHER' THEN 'OTHER_CONCEDENT_DECISION'
                    ELSE "s"."value"
                END AS "subject",
                "s"."position"
            FROM "procedure_complaint" AS "pc"
            CROSS JOIN LATERAL unnest("pc"."complaintSubject"::text[]) WITH ORDINALITY AS "s"("value", "position")
        ) AS "renamed"
        GROUP BY "renamed"."id", "renamed"."subject"
    ) AS "first"
    GROUP BY "first"."id"
) AS "mapped"
WHERE "c"."id" = "mapped"."id"
  AND "c"."complaintSubject"::text[] && ARRAY['NOTICE', 'DOCUMENTATION', 'CONDITIONS', 'CRITERIA', 'OTHER'];

DO $$
DECLARE
    "remainingCount" integer;
BEGIN
    SELECT count(*) INTO "remainingCount"
    FROM "procedure_complaint"
    WHERE "complaintSubject"::text[] && ARRAY['NOTICE', 'DOCUMENTATION', 'CONDITIONS', 'CRITERIA', 'OTHER'];

    IF "remainingCount" > 0 THEN
        RAISE EXCEPTION
            'Migration aborted: % complaint(s) still carry a removed complaint subject.',
            "remainingCount";
    END IF;
END $$;

-- 2. AlterEnum
BEGIN;
CREATE TYPE "ComplaintSubject_new" AS ENUM ('OPENING_DECISION', 'CONCESSIONAIRE_SELECTION_DECISION', 'TERMINATION_DECISION', 'TERMINATION_WITH_NEW_PROCEDURE_DECISION', 'TERMINATION_WITH_REPEAT_PROCEDURE_DECISION', 'COMMISSION_EXCLUSION_DECISION', 'OTHER_CONCEDENT_DECISION', 'ACTION', 'INACTION');
ALTER TABLE "procedure_complaint" ALTER COLUMN "complaintSubject" TYPE "ComplaintSubject_new"[] USING ("complaintSubject"::text::"ComplaintSubject_new"[]);
ALTER TYPE "ComplaintSubject" RENAME TO "ComplaintSubject_old";
ALTER TYPE "ComplaintSubject_new" RENAME TO "ComplaintSubject";
DROP TYPE "public"."ComplaintSubject_old";
COMMIT;

-- 3. AlterTable
ALTER TABLE "procedure_complaint" DROP COLUMN "complaintSubjectOther";

-- 4. CreateTable
CREATE TABLE "procedure_complaint_additional_document" (
    "id" UUID NOT NULL,
    "procedureComplaintId" UUID NOT NULL,
    "documentId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "procedure_complaint_additional_document_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "procedure_complaint_additional_document_documentId_key" ON "procedure_complaint_additional_document"("documentId");

-- CreateIndex
CREATE INDEX "procedure_complaint_additional_document_procedureComplaintI_idx" ON "procedure_complaint_additional_document"("procedureComplaintId");

-- AddForeignKey
ALTER TABLE "procedure_complaint_additional_document" ADD CONSTRAINT "procedure_complaint_additional_document_procedureComplaint_fkey" FOREIGN KEY ("procedureComplaintId") REFERENCES "procedure_complaint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_complaint_additional_document" ADD CONSTRAINT "procedure_complaint_additional_document_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 5. Move every receipt PDF into the new table as the complaint's single
--    accompanying document, stamped with the complaint's last writer.
INSERT INTO "procedure_complaint_additional_document"
    ("id", "procedureComplaintId", "documentId", "createdAt", "createdByUserId", "updatedAt", "updatedByUserId")
SELECT
    gen_random_uuid(),
    "c"."id",
    "c"."receiptDocumentId",
    "c"."updatedAt",
    "c"."updatedByUserId",
    "c"."updatedAt",
    "c"."updatedByUserId"
FROM "procedure_complaint" AS "c"
WHERE "c"."receiptDocumentId" IS NOT NULL;

DO $$
DECLARE
    "receiptCount" integer;
    "movedCount" integer;
BEGIN
    SELECT count(*) INTO "receiptCount"
    FROM "procedure_complaint"
    WHERE "receiptDocumentId" IS NOT NULL;

    SELECT count(*) INTO "movedCount"
    FROM "procedure_complaint_additional_document" AS "d"
    JOIN "procedure_complaint" AS "c"
        ON "c"."id" = "d"."procedureComplaintId"
        AND "c"."receiptDocumentId" = "d"."documentId";

    IF "receiptCount" <> "movedCount" THEN
        RAISE EXCEPTION
            'Migration aborted: % receipt document(s) but % accompanying-document row(s) were created.',
            "receiptCount", "movedCount";
    END IF;
END $$;

-- 6. DropForeignKey
ALTER TABLE "procedure_complaint" DROP CONSTRAINT "procedure_complaint_receiptDocumentId_fkey";

-- DropIndex
DROP INDEX "procedure_complaint_receiptDocumentId_key";

-- AlterTable
ALTER TABLE "procedure_complaint" DROP COLUMN "receiptDocumentId";

-- 7. Several complaints may now be live at once; the partial unique index from
--    20260803120000_add_procedure_complaint is the last trace of the single-live
--    rule.
DROP INDEX "procedure_complaint_one_live_per_procedure";

-- 8. AlterTable
ALTER TABLE "procedure_complaint" ADD COLUMN     "suspensionRequested" BOOLEAN;

-- Every complaint that reached the reviewing body did so through the manual
-- suspend button, so it answers the new question with "yes". Draft and filled
-- complaints answer it on their next save.
UPDATE "procedure_complaint"
SET "suspensionRequested" = true
WHERE "status" IN ('IN_PROGRESS', 'UPHELD', 'REJECTED', 'PRELIMINARY_EXECUTION');
