-- ADR 0035: a complaint keeps only its workflow (DRAFT → FILLED → PUBLISHED),
-- its reviewing body is the КЗК or the ВАС, and the reviewing body's ruling
-- moves to procedure_complaint_decision (one row per decision). The complainant
-- identifier, address and e-mail, the legal basis, the description and the
-- suspension request are dropped. Procedures are not touched: a SUSPENDED
-- procedure stays suspended until it is resumed by hand.

-- 1. Every body other than the КЗК and the ВАС is migrated to the КЗК.
UPDATE "procedure_complaint"
SET "reviewBody" = 'CPC'
WHERE "reviewBody" IN ('ADMINISTRATIVE_COURT', 'OTHER');

-- 2. A decided complaint with complete ruling data becomes one decision row.
INSERT INTO "procedure_complaint_decision" (
    "id",
    "procedureComplaintId",
    "reviewBody",
    "decisionNumber",
    "decisionDate",
    "status",
    "documentId",
    "createdAt",
    "createdByUserId",
    "updatedAt",
    "updatedByUserId"
)
SELECT
    uuidv7(),
    "c"."id",
    COALESCE("c"."reviewBody", 'CPC'),
    "c"."decisionNumber",
    "c"."decisionDate",
    "c"."status"::text::"ProcedureComplaintDecisionStatus",
    "c"."decisionDocumentId",
    "c"."updatedAt",
    "c"."updatedByUserId",
    "c"."updatedAt",
    "c"."updatedByUserId"
FROM "procedure_complaint" AS "c"
WHERE "c"."status" IN ('UPHELD', 'REJECTED', 'PRELIMINARY_EXECUTION')
  AND "c"."decisionNumber" IS NOT NULL
  AND "c"."decisionDate" IS NOT NULL
  AND "c"."decisionDocumentId" IS NOT NULL
  AND NOT EXISTS (
      SELECT 1
      FROM "procedure_complaint_decision" AS "d"
      WHERE "d"."procedureComplaintId" = "c"."id"
  );

-- Complaints decided UPHELD before 26 October 2026 carry no ruling data (ADR
-- 0018); their outcome survives only in the application log.
DO $$
DECLARE
    "incompleteCount" integer;
BEGIN
    SELECT count(*) INTO "incompleteCount"
    FROM "procedure_complaint"
    WHERE "status" IN ('UPHELD', 'REJECTED', 'PRELIMINARY_EXECUTION')
      AND (
          "decisionNumber" IS NULL
          OR "decisionDate" IS NULL
          OR "decisionDocumentId" IS NULL
      );

    RAISE NOTICE
        '% decided complaint(s) had no complete ruling data and got no decision row.',
        "incompleteCount";
END $$;

-- 3. Every published or decided complaint becomes PUBLISHED.
UPDATE "procedure_complaint"
SET "status" = 'PUBLISHED'
WHERE "status" IN ('IN_PROGRESS', 'UPHELD', 'REJECTED', 'PRELIMINARY_EXECUTION');

DO $$
DECLARE
    "remainingCount" integer;
BEGIN
    SELECT count(*) INTO "remainingCount"
    FROM "procedure_complaint"
    WHERE "status" NOT IN ('DRAFT', 'FILLED', 'PUBLISHED')
       OR "reviewBody" NOT IN ('CPC', 'SAC');

    IF "remainingCount" > 0 THEN
        RAISE EXCEPTION
            'Migration aborted: % complaint(s) still carry a removed status or reviewing body.',
            "remainingCount";
    END IF;
END $$;

-- 4. AlterEnum
BEGIN;
CREATE TYPE "ComplaintReviewBody_new" AS ENUM ('CPC', 'SAC');
ALTER TABLE "procedure_complaint" ALTER COLUMN "reviewBody" TYPE "ComplaintReviewBody_new" USING ("reviewBody"::text::"ComplaintReviewBody_new");
ALTER TABLE "procedure_complaint_decision" ALTER COLUMN "reviewBody" TYPE "ComplaintReviewBody_new" USING ("reviewBody"::text::"ComplaintReviewBody_new");
ALTER TYPE "ComplaintReviewBody" RENAME TO "ComplaintReviewBody_old";
ALTER TYPE "ComplaintReviewBody_new" RENAME TO "ComplaintReviewBody";
DROP TYPE "public"."ComplaintReviewBody_old";
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "ProcedureComplaintStatus_new" AS ENUM ('DRAFT', 'FILLED', 'PUBLISHED');
ALTER TABLE "public"."procedure_complaint" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "procedure_complaint" ALTER COLUMN "status" TYPE "ProcedureComplaintStatus_new" USING ("status"::text::"ProcedureComplaintStatus_new");
ALTER TYPE "ProcedureComplaintStatus" RENAME TO "ProcedureComplaintStatus_old";
ALTER TYPE "ProcedureComplaintStatus_new" RENAME TO "ProcedureComplaintStatus";
DROP TYPE "public"."ProcedureComplaintStatus_old";
ALTER TABLE "procedure_complaint" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
COMMIT;

-- DropForeignKey
ALTER TABLE "procedure_complaint" DROP CONSTRAINT "procedure_complaint_decisionDocumentId_fkey";

-- DropIndex
DROP INDEX "procedure_complaint_decisionDocumentId_key";

-- AlterTable
ALTER TABLE "procedure_complaint" DROP COLUMN "complainantAddress",
DROP COLUMN "complainantEmail",
DROP COLUMN "complainantId",
DROP COLUMN "decisionDate",
DROP COLUMN "decisionDocumentId",
DROP COLUMN "decisionNumber",
DROP COLUMN "description",
DROP COLUMN "legalBasis",
DROP COLUMN "reviewBodyOther",
DROP COLUMN "suspensionRequested";

-- DropEnum
DROP TYPE "ComplaintLegalBasis";
