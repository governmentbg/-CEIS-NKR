-- CreateEnum
CREATE TYPE "ProcedureComplaintDecisionType" AS ENUM ('DECISION', 'RULING');

-- DropForeignKey
ALTER TABLE "procedure_complaint_decision_ruling" DROP CONSTRAINT "procedure_complaint_decision_ruling_documentId_fkey";

-- DropForeignKey
ALTER TABLE "procedure_complaint_decision_ruling" DROP CONSTRAINT "procedure_complaint_decision_ruling_procedureComplaintDeci_fkey";

-- AlterTable
ALTER TABLE "procedure_complaint_decision" DROP COLUMN "status",
ADD COLUMN     "type" "ProcedureComplaintDecisionType";

-- DropTable
DROP TABLE "procedure_complaint_decision_ruling";

-- DropEnum
DROP TYPE "ProcedureComplaintDecisionStatus";

-- Every row recorded before this migration was entered as a reviewing body's
-- decision; rulings were only ever attached to one as extra files.
UPDATE "procedure_complaint_decision"
SET "type" = 'DECISION'
WHERE "type" IS NULL;

DO $$
DECLARE
    "remainingCount" integer;
BEGIN
    SELECT count(*) INTO "remainingCount"
    FROM "procedure_complaint_decision"
    WHERE "type" IS NULL;

    IF "remainingCount" > 0 THEN
        RAISE EXCEPTION
            'Migration aborted: % procedure complaint decision(s) still have no type.',
            "remainingCount";
    END IF;
END $$;
