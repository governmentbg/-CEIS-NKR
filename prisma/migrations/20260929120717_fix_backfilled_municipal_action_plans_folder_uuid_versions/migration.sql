-- Corrects folder rows whose id was generated with Postgres's gen_random_uuid()
-- (always version 4) by the 20260910142758_add_municipal_action_plans_folder
-- backfill instead of the application's version-7 id scheme, which the app's
-- uuIdSchema requires for every id it validates: a version-4 folder id is
-- refused as the target of file uploads and subfolder creation. Folder ids
-- referenced as parentFolderId on "folder" and "file", or as folderId on
-- "concedent_root_folder_entry", "folder_access" and "public_content_item",
-- are all ON UPDATE CASCADE, so reassigning "folder"."id" here updates every
-- reference automatically.
UPDATE "folder"
SET "id" = uuidv7()
WHERE substring("id"::text, 15, 1) <> '7';

-- Assert every row now has a version-7 id. A gap here means a UUID
-- generation regression needs investigation rather than a silent partial fix.
DO $$
DECLARE "invalidFolderCount" integer;
BEGIN
    SELECT count(*) INTO "invalidFolderCount"
    FROM "folder"
    WHERE substring("id"::text, 15, 1) <> '7';

    IF "invalidFolderCount" > 0 THEN
        RAISE EXCEPTION
            'UUID version fix incomplete: % folder row(s) still lack a version-7 id.',
            "invalidFolderCount";
    END IF;
END $$;
