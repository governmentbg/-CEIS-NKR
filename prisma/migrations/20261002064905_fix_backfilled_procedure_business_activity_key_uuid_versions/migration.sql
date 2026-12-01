-- Corrects business activity keys generated with Postgres's gen_random_uuid()
-- (always version 4) by the
-- 20260910120000_convert_procedure_business_activities_to_json_list backfill
-- instead of the application's version-7 id scheme, which the app's uuIdSchema
-- requires: a version-4 key is refused when the procedure's basic data is
-- saved. An amendment copies its source procedure's activities with their
-- keys, and the amendment comparison matches activities by key, so each old
-- key is mapped to a single new key shared by every procedure carrying it.
CREATE TEMP TABLE "_business_activity_key_map" AS
SELECT "old_key", uuidv7()::text AS "new_key"
FROM (
    SELECT DISTINCT "activity"->>'key' AS "old_key"
    FROM "procedure",
        jsonb_array_elements(
            CASE WHEN jsonb_typeof("businessActivities") = 'array' THEN "businessActivities" END
        ) AS "activity"
    WHERE substring("activity"->>'key', 15, 1) <> '7'
) AS "invalid_keys";

UPDATE "procedure" AS "p"
SET "businessActivities" = (
    SELECT jsonb_agg(
        CASE
            WHEN "m"."new_key" IS NULL THEN "a"."activity"
            ELSE jsonb_set("a"."activity", '{key}', to_jsonb("m"."new_key"))
        END
        ORDER BY "a"."position"
    )
    FROM jsonb_array_elements("p"."businessActivities")
        WITH ORDINALITY AS "a"("activity", "position")
    LEFT JOIN "_business_activity_key_map" AS "m"
        ON "m"."old_key" = "a"."activity"->>'key'
)
WHERE jsonb_typeof("p"."businessActivities") = 'array'
    AND EXISTS (
        SELECT 1
        FROM jsonb_array_elements(
            CASE WHEN jsonb_typeof("p"."businessActivities") = 'array' THEN "p"."businessActivities" END
        ) AS "activity"
        WHERE substring("activity"->>'key', 15, 1) <> '7'
    );

-- Assert every activity now has a version-7 key. A gap here means a UUID
-- generation regression needs investigation rather than a silent partial fix.
DO $$
DECLARE "invalidKeyCount" integer;
BEGIN
    SELECT count(*) INTO "invalidKeyCount"
    FROM "procedure",
        jsonb_array_elements(
            CASE WHEN jsonb_typeof("businessActivities") = 'array' THEN "businessActivities" END
        ) AS "activity"
    WHERE substring("activity"->>'key', 15, 1) <> '7';

    IF "invalidKeyCount" > 0 THEN
        RAISE EXCEPTION
            'UUID version fix incomplete: % business activity key(s) still lack version 7.',
            "invalidKeyCount";
    END IF;
END $$;

DROP TABLE "_business_activity_key_map";
