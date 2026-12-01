-- Corrects registry-file rows whose id was generated with Postgres's
-- gen_random_uuid() (always version 4) by the 20260916092050_add_procedure_batch
-- backfill instead of the application's version-7 id scheme, which the app's
-- uuIdSchema requires for every id it validates: a version-4 batch id is
-- refused as an upload scope, as the attach and close actions' input, and by
-- the public closing-document download route. "procedure"."batchId" references
-- "procedure_batch"."id" ON UPDATE CASCADE, so reassigning the id here updates
-- every procedure in the file automatically.
UPDATE "procedure_batch"
SET "id" = uuidv7()
WHERE substring("id"::text, 15, 1) <> '7';

-- Assert every row now has a version-7 id. A gap here means a UUID
-- generation regression needs investigation rather than a silent partial fix.
DO $$
DECLARE "invalidBatchCount" integer;
BEGIN
    SELECT count(*) INTO "invalidBatchCount"
    FROM "procedure_batch"
    WHERE substring("id"::text, 15, 1) <> '7';

    IF "invalidBatchCount" > 0 THEN
        RAISE EXCEPTION
            'UUID version fix incomplete: % procedure_batch row(s) still lack a version-7 id.',
            "invalidBatchCount";
    END IF;
END $$;
