-- Corrects rows whose id was generated with Postgres's gen_random_uuid()
-- (always version 4) by earlier backfill migrations
-- (20260618121032_add_concedent_contact_details,
-- 20260708083638_seed_folder_structure_for_existing_concedents) instead of
-- the application's version-7 id scheme, which the app's uuIdSchema requires
-- for every id it validates. Folder ids referenced as parentFolderId on
-- "folder" and "file", or as folderId on "concedent_root_folder_entry",
-- "folder_access" and "public_content_item", are all ON UPDATE CASCADE, so
-- reassigning "folder"."id" here updates every reference automatically.
UPDATE "folder"
SET "id" = uuidv7()
WHERE substring("id"::text, 15, 1) <> '7';

UPDATE "concedent_contact_details"
SET "id" = uuidv7()
WHERE substring("id"::text, 15, 1) <> '7';

-- Assert every row now has a version-7 id. A gap here means a UUID
-- generation regression needs investigation rather than a silent partial fix.
DO $$
DECLARE
    "invalidFolderCount" integer;
    "invalidContactDetailsCount" integer;
BEGIN
    SELECT count(*) INTO "invalidFolderCount"
    FROM "folder"
    WHERE substring("id"::text, 15, 1) <> '7';

    SELECT count(*) INTO "invalidContactDetailsCount"
    FROM "concedent_contact_details"
    WHERE substring("id"::text, 15, 1) <> '7';

    IF "invalidFolderCount" > 0 OR "invalidContactDetailsCount" > 0 THEN
        RAISE EXCEPTION
            'UUID version fix incomplete: % folder row(s) and % concedent_contact_details row(s) still lack a version-7 id.',
            "invalidFolderCount", "invalidContactDetailsCount";
    END IF;
END $$;