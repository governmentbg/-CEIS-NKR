-- Feedback from АМС (work item 10362): the complaint legal bases чл. 47, 48 and
-- 49 ЗК are replaced by чл. 156, ал. 1, чл. 156, ал. 3 and чл. 178, ал. 1 ЗК.
-- The registry is not live yet, so every removed value is rewritten to
-- ART_156_PARA_1_ZK, deduplicated while keeping each value's first position,
-- before the enum swap.

-- 1. Map the removed legal bases onto ART_156_PARA_1_ZK.
UPDATE "procedure_complaint" AS "c"
SET "legalBasis" = "mapped"."legalBases"
FROM (
    SELECT
        "first"."id",
        array_agg("first"."legalBasis"::"ComplaintLegalBasis" ORDER BY "first"."position") AS "legalBases"
    FROM (
        SELECT
            "renamed"."id",
            "renamed"."legalBasis",
            min("renamed"."position") AS "position"
        FROM (
            SELECT
                "pc"."id",
                CASE
                    WHEN "b"."value" IN ('ART_47_ZK', 'ART_48_ZK', 'ART_49_ZK') THEN 'ART_156_PARA_1_ZK'
                    ELSE "b"."value"
                END AS "legalBasis",
                "b"."position"
            FROM "procedure_complaint" AS "pc"
            CROSS JOIN LATERAL unnest("pc"."legalBasis"::text[]) WITH ORDINALITY AS "b"("value", "position")
        ) AS "renamed"
        GROUP BY "renamed"."id", "renamed"."legalBasis"
    ) AS "first"
    GROUP BY "first"."id"
) AS "mapped"
WHERE "c"."id" = "mapped"."id"
  AND "c"."legalBasis"::text[] && ARRAY['ART_47_ZK', 'ART_48_ZK', 'ART_49_ZK'];

DO $$
DECLARE
    "remainingCount" integer;
BEGIN
    SELECT count(*) INTO "remainingCount"
    FROM "procedure_complaint"
    WHERE "legalBasis"::text[] && ARRAY['ART_47_ZK', 'ART_48_ZK', 'ART_49_ZK'];

    IF "remainingCount" > 0 THEN
        RAISE EXCEPTION
            'Migration aborted: % complaint(s) still carry a removed legal basis.',
            "remainingCount";
    END IF;
END $$;

-- 2. AlterEnum
BEGIN;
CREATE TYPE "ComplaintLegalBasis_new" AS ENUM ('ART_156_PARA_1_ZK', 'ART_156_PARA_3_ZK', 'ART_178_PARA_1_ZK');
ALTER TABLE "procedure_complaint" ALTER COLUMN "legalBasis" TYPE "ComplaintLegalBasis_new"[] USING ("legalBasis"::text::"ComplaintLegalBasis_new"[]);
ALTER TYPE "ComplaintLegalBasis" RENAME TO "ComplaintLegalBasis_old";
ALTER TYPE "ComplaintLegalBasis_new" RENAME TO "ComplaintLegalBasis";
DROP TYPE "public"."ComplaintLegalBasis_old";
COMMIT;
