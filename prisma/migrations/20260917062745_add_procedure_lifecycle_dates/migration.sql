-- AlterTable
ALTER TABLE "procedure" ADD COLUMN     "finishedAt" TIMESTAMPTZ(3),
ADD COLUMN     "resumptionAt" TIMESTAMPTZ(3),
ADD COLUMN     "suspendedAt" TIMESTAMPTZ(3);

-- Seeds the rows the CHECK constraints below would otherwise reject. Procedures
-- that reached a terminal or suspended status before these columns existed carry
-- no date, and PostgreSQL validates a CHECK against every existing row the moment
-- it is added, so the seed has to run first.
--
-- The decision date is the best available evidence for when a procedure finished
-- and is what the register already cites; `updatedAt` stands in where a decision
-- carries none, and for a suspension, which has no decision to date it. Neither is
-- exact for a row written long ago, and no attempt is made to recover the rest:
-- suspensions that ended before this migration are unrecoverable, and those rows
-- keep the NULL that says so.
UPDATE "procedure" p
SET "finishedAt" = COALESCE(td."decisionDate", p."updatedAt")
FROM "termination_decision" td
WHERE td."procedureId" = p."id" AND p."status" = 'TERMINATED';

UPDATE "procedure" p
SET "finishedAt" = COALESCE(csd."decisionDate", p."updatedAt")
FROM "concessionaire_selection_decision" csd
WHERE csd."procedureId" = p."id" AND p."status" = 'COMPLETED';

UPDATE "procedure"
SET "finishedAt" = "updatedAt"
WHERE "status" IN ('COMPLETED', 'TERMINATED') AND "finishedAt" IS NULL;

UPDATE "procedure"
SET "suspendedAt" = "updatedAt"
WHERE "status" = 'SUSPENDED' AND "suspendedAt" IS NULL;

DO $$
DECLARE
    undated_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO undated_count
    FROM "procedure"
    WHERE (("status" IN ('COMPLETED', 'TERMINATED')) <> ("finishedAt" IS NOT NULL))
       OR (("status" = 'SUSPENDED') <> ("suspendedAt" IS NOT NULL));

    IF undated_count > 0 THEN
        RAISE EXCEPTION
            'Lifecycle date backfill left % procedure row(s) inconsistent with their status.',
            undated_count;
    END IF;
END $$;

-- Ties each date to the status that sets it, in both directions, so a transition
-- that forgets to stamp or to clear one fails the write instead of leaving the
-- public register's period filters quietly wrong. Prisma cannot express a CHECK,
-- so these are written by hand. resumptionAt gets none: a procedure open for
-- submission may legitimately carry one (it was resumed) or not (it never was).
ALTER TABLE "procedure" ADD CONSTRAINT "procedure_finished_at_check"
    CHECK (("status" IN ('COMPLETED', 'TERMINATED')) = ("finishedAt" IS NOT NULL));

ALTER TABLE "procedure" ADD CONSTRAINT "procedure_suspended_at_check"
    CHECK (("status" = 'SUSPENDED') = ("suspendedAt" IS NOT NULL));
