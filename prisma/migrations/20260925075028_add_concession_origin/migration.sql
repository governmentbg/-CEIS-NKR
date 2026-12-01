-- CreateEnum
CREATE TYPE "ConcessionOrigin" AS ENUM ('PROCEDURE', 'ANNEX_4_EXCEPTION', 'SPECIAL_LAW');

-- AlterTable
ALTER TABLE "concession" ADD COLUMN     "origin" "ConcessionOrigin",
ALTER COLUMN "concessionSubjectType" DROP NOT NULL;

-- Backfill the origin of every existing concession. Until now a ЗК concession
-- could only be born from a completed procedure (concession_law_origin_check),
-- so the law alone decides it. An amendment copies its original's law, so the
-- same rule holds for it. `origin` is made NOT NULL by the next migration.
-- Abort if an existing ЗК original somehow lacks its procedure: that row would
-- be misclassified as procedure-born.
DO $$
DECLARE
    "orphanZkCount" integer;
BEGIN
    SELECT count(*) INTO "orphanZkCount"
    FROM "concession"
    WHERE "law" = 'ZK'
    AND "amendmentOfConcessionId" IS NULL
    AND "procedureId" IS NULL;

    IF "orphanZkCount" > 0 THEN
        RAISE EXCEPTION
            'Backfill aborted: % ЗК concession(s) have no procedure; classify them manually before re-running.',
            "orphanZkCount";
    END IF;
END $$;

UPDATE "concession"
SET "origin" = CASE
    WHEN "law" = 'ZK' THEN 'PROCEDURE'::"ConcessionOrigin"
    ELSE 'SPECIAL_LAW'::"ConcessionOrigin"
END
WHERE "origin" IS NULL;

DO $$
DECLARE
    "missingOriginCount" integer;
BEGIN
    SELECT count(*) INTO "missingOriginCount"
    FROM "concession"
    WHERE "origin" IS NULL;

    IF "missingOriginCount" > 0 THEN
        RAISE EXCEPTION
            'Backfill incomplete: % concession(s) still have no origin.',
            "missingOriginCount";
    END IF;
END $$;
