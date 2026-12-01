-- Convert Procedure.businessActivities from a single free-text column into a
-- keyed list `{ key, description }`, mirroring Concession.economicActivities.
-- No procedure notice currently reports this field row-by-row; the key exists
-- for parity with that pattern rather than a present publishing need.
--
-- The type change forces PostgreSQL to drop and recreate the column, which
-- would otherwise discard every existing value. The old text is captured
-- first and restored below as a single-item list, keyed with a freshly minted
-- id since the column carried no row identity of its own to reuse.
CREATE TEMP TABLE "_procedure_business_activities_backfill" AS
SELECT "id", "businessActivities" AS "old_value"
FROM "procedure"
WHERE "businessActivities" IS NOT NULL;

-- AlterTable
ALTER TABLE "procedure" DROP COLUMN "businessActivities",
ADD COLUMN     "businessActivities" JSONB;

UPDATE "procedure" AS "p"
SET "businessActivities" = jsonb_build_array(
    jsonb_build_object('key', gen_random_uuid()::text, 'description', "b"."old_value")
)
FROM "_procedure_business_activities_backfill" AS "b"
WHERE "p"."id" = "b"."id";

-- Assert no preserved value was lost restoring it onto the recreated column.
DO $$
DECLARE
    "missingCount" integer;
BEGIN
    SELECT count(*) INTO "missingCount"
    FROM "procedure" AS "p"
    JOIN "_procedure_business_activities_backfill" AS "b" ON "b"."id" = "p"."id"
    WHERE "p"."businessActivities" IS NULL;

    IF "missingCount" > 0 THEN
        RAISE EXCEPTION
            'Backfill incomplete: % procedure(s) lost their businessActivities value converting to the JSON list shape.',
            "missingCount";
    END IF;
END $$;

DROP TABLE "_procedure_business_activities_backfill";
