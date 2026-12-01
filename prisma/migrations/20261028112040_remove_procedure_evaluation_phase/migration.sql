-- The registry stops tracking the evaluation phase (docs/adr/0034): a published
-- procedure is OPEN until it completes or is terminated, suspensions aside. Data
-- moves precede every destructive step.

-- 1. Both open phases become OPEN, added to the type by
--    20261028111934_add_procedure_status_open.
UPDATE "procedure" SET "status" = 'OPEN'
WHERE "status" IN ('OPEN_SUBMISSION', 'OPEN_EVALUATION');

DO $$
DECLARE
    "remainingCount" integer;
BEGIN
    SELECT count(*) INTO "remainingCount"
    FROM "procedure"
    WHERE "status"::text IN ('OPEN_SUBMISSION', 'OPEN_EVALUATION');

    IF "remainingCount" > 0 THEN
        RAISE EXCEPTION
            'Migration aborted: % procedure(s) still carry a removed status.',
            "remainingCount";
    END IF;
END $$;

-- 2. A procedure carrying the resume flag had its suspension released by a
--    ruling and waited only for a corrigendum to publish; nothing resumes it once
--    the flag is gone, and a releasing ruling now resumes at once. It is resumed
--    here as resumeProcedureFromSuspension would, logged in the same statement
--    and attributed to the last writer of the row, the ruling that set the flag.
WITH "resumed" AS (
    UPDATE "procedure"
    SET "status" = 'OPEN',
        "suspendedAt" = NULL,
        "resumptionAt" = now(),
        "updatedAt" = now()
    WHERE "status" = 'SUSPENDED' AND "awaitsResumeOnAmendmentApply"
    RETURNING "id", "updatedByUserId"
)
INSERT INTO "application_log_entry"
    ("id", "moduleType", "operationType", "createdByUserId", "context", "createdAt")
SELECT
    uuidv7(),
    'Procedure',
    'ResumeProcedureFromSuspension',
    "updatedByUserId",
    jsonb_build_object('procedureId', "id", 'resumedToStatus', 'OPEN'),
    now()
FROM "resumed";

-- 3. The submission-deadline sweep was the index's only reader, and a suspension
--    always returns to OPEN, so neither suspension column has anything left to
--    say. suspendedFromStatus is the type's other user and goes before the swap.
-- DropIndex
DROP INDEX "procedure_status_submissionDeadline_idx";

-- AlterTable
ALTER TABLE "procedure" DROP COLUMN "awaitsResumeOnAmendmentApply",
DROP COLUMN "suspendedFromStatus";

-- 4. The hand-written CHECKs and the partial unique index store their status
--    literals typed with the old enum, so the swap below cannot rewrite them.
--    They are dropped here and restated unchanged after it, from
--    20260916092050_add_procedure_batch, 20260917062745_add_procedure_lifecycle_dates,
--    20260921080504_add_soft_delete_to_concession_and_procedure and
--    20261021063319_add_legacy_amounts_bgn.
DROP INDEX "procedure_one_live_procedure_per_batch";
ALTER TABLE "procedure" DROP CONSTRAINT "procedure_finished_at_check";
ALTER TABLE "procedure" DROP CONSTRAINT "procedure_suspended_at_check";
ALTER TABLE "procedure" DROP CONSTRAINT "procedure_deleted_at_check";
ALTER TABLE "procedure" DROP CONSTRAINT "procedure_estimated_value_bgn_check";

-- AlterEnum
BEGIN;
CREATE TYPE "ProcedureStatus_new" AS ENUM ('DRAFT', 'PENDING_PUBLICATION', 'OPEN', 'SUSPENDED', 'COMPLETED', 'TERMINATED', 'DELETED');
ALTER TABLE "public"."procedure" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "procedure" ALTER COLUMN "status" TYPE "ProcedureStatus_new" USING ("status"::text::"ProcedureStatus_new");
ALTER TYPE "ProcedureStatus" RENAME TO "ProcedureStatus_old";
ALTER TYPE "ProcedureStatus_new" RENAME TO "ProcedureStatus";
DROP TYPE "public"."ProcedureStatus_old";
ALTER TABLE "procedure" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
COMMIT;

CREATE UNIQUE INDEX "procedure_one_live_procedure_per_batch"
    ON "procedure"("batchId")
    WHERE "status" NOT IN ('COMPLETED', 'TERMINATED');

ALTER TABLE "procedure" ADD CONSTRAINT "procedure_finished_at_check"
    CHECK (("status" IN ('COMPLETED', 'TERMINATED')) = ("finishedAt" IS NOT NULL));

ALTER TABLE "procedure" ADD CONSTRAINT "procedure_suspended_at_check"
    CHECK (("status" = 'SUSPENDED') = ("suspendedAt" IS NOT NULL));

ALTER TABLE "procedure" ADD CONSTRAINT "procedure_deleted_at_check"
    CHECK (("status" = 'DELETED') = ("deletedAt" IS NOT NULL));

ALTER TABLE "procedure" ADD CONSTRAINT "procedure_estimated_value_bgn_check" CHECK (
    "estimatedValueBgn" IS NULL
    OR ("isMigrated" AND "amendmentOfProcedureId" IS NULL AND "status" IN ('COMPLETED', 'TERMINATED'))
);

-- 5. pg-boss persists crons in pgboss.schedule, so the deleted worker's schedule
--    would keep producing jobs nobody consumes. A fresh database has no pgboss
--    schema until a worker first starts, hence the guard. The empty queue row
--    stays: pg-boss partitions jobs per queue, which hand-written SQL cannot
--    remove cleanly.
DO $$
BEGIN
    IF to_regclass('pgboss.schedule') IS NOT NULL THEN
        DELETE FROM pgboss.schedule WHERE name = 'procedure-submission-deadline';
    END IF;
END $$;
