-- Backfill system folder structure for concedents created before automatic
-- folder-structure creation existed (core.concedent.created.v1 handler).
-- Mirrors ConcedentCreatedCreateFolderStructure / Folder.create().
-- Abort if any concedentType/organizationName pair is shared by multiple
-- concedents where at least one still needs this backfill: folder identity
-- below is resolved by (parentFolderId, name), which has no DB uniqueness
-- constraint, so a collision would silently attribute one concedent's
-- folder/access to a different concedent's organization.
DO $$
DECLARE
    "collidingConcedentCount" integer;
BEGIN
    SELECT count(DISTINCT "c"."id") INTO "collidingConcedentCount"
    FROM "concedent" "c"
    WHERE NOT EXISTS (
        SELECT 1 FROM "concedent_root_folders" "crf"
        WHERE "crf"."concedentOrganizationId" = "c"."organizationId"
    )
    AND EXISTS (
        SELECT 1 FROM "concedent" "other"
        WHERE "other"."id" <> "c"."id"
        AND "other"."concedentType" = "c"."concedentType"
        AND "other"."organizationName" = "c"."organizationName"
    );

    IF "collidingConcedentCount" > 0 THEN
        RAISE EXCEPTION
            'Backfill aborted: % concedent(s) share a concedentType/organizationName with another concedent; resolve the naming collision manually before re-running.',
            "collidingConcedentCount";
    END IF;
END $$;

-- 1. Organization folder under the concedent-type root folder
WITH
    "target" AS (
        SELECT
            "concedent"."organizationName" AS "organizationName",
            "concedent"."createdByUserId" AS "createdByUserId",
            "concedent"."updatedByUserId" AS "updatedByUserId",
            "root"."id" AS "rootFolderId"
        FROM
            "concedent"
            JOIN "folder" AS "root" ON "root"."parentFolderId" IS NULL
            AND "root"."type" = 'system'::"FolderType"
            AND "root"."name" = CASE "concedent"."concedentType"
                WHEN 'state' THEN 'Държавни концесии'
                WHEN 'municipal' THEN 'Общински концесии'
            END
        WHERE
            NOT EXISTS (
                SELECT
                    1
                FROM
                    "concedent_root_folders" "crf"
                WHERE
                    "crf"."concedentOrganizationId" = "concedent"."organizationId"
            )
            AND NOT EXISTS (
                SELECT
                    1
                FROM
                    "folder" AS "existing"
                WHERE
                    "existing"."parentFolderId" = "root"."id"
                    AND "existing"."name" = "concedent"."organizationName"
            )
    )
INSERT INTO
    "folder" (
        "id",
        "name",
        "parentFolderId",
        "type",
        "isPublic",
        "createdByUserId",
        "updatedByUserId"
    )
SELECT
    gen_random_uuid(),
    "organizationName",
    "rootFolderId",
    'system'::"FolderType",
    FALSE,
    "createdByUserId",
    "updatedByUserId"
FROM
    "target";

-- 2. Folder access for the organization folder, granted to the concedent's organization
WITH
    "target" AS (
        SELECT
            "concedent"."organizationId" AS "organizationId",
            "orgFolder"."id" AS "folderId"
        FROM
            "concedent"
            JOIN "folder" AS "root" ON "root"."parentFolderId" IS NULL
            AND "root"."type" = 'system'::"FolderType"
            AND "root"."name" = CASE "concedent"."concedentType"
                WHEN 'state' THEN 'Държавни концесии'
                WHEN 'municipal' THEN 'Общински концесии'
            END
            JOIN "folder" AS "orgFolder" ON "orgFolder"."parentFolderId" = "root"."id"
            AND "orgFolder"."name" = "concedent"."organizationName"
        WHERE
            NOT EXISTS (
                SELECT
                    1
                FROM
                    "concedent_root_folders" "crf"
                WHERE
                    "crf"."concedentOrganizationId" = "concedent"."organizationId"
            )
            AND NOT EXISTS (
                SELECT
                    1
                FROM
                    "folder_access" AS "existing"
                WHERE
                    "existing"."folderId" = "orgFolder"."id"
                    AND "existing"."organizationId" = "concedent"."organizationId"
            )
    )
INSERT INTO
    "folder_access" ("id", "folderId", "organizationId")
SELECT
    gen_random_uuid(),
    "folderId",
    "organizationId"
FROM
    "target";

-- 3. "Годишни отчети" child folder under the organization folder
WITH
    "target" AS (
        SELECT
            "concedent"."createdByUserId" AS "createdByUserId",
            "concedent"."updatedByUserId" AS "updatedByUserId",
            "orgFolder"."id" AS "orgFolderId"
        FROM
            "concedent"
            JOIN "folder" AS "root" ON "root"."parentFolderId" IS NULL
            AND "root"."type" = 'system'::"FolderType"
            AND "root"."name" = CASE "concedent"."concedentType"
                WHEN 'state' THEN 'Държавни концесии'
                WHEN 'municipal' THEN 'Общински концесии'
            END
            JOIN "folder" AS "orgFolder" ON "orgFolder"."parentFolderId" = "root"."id"
            AND "orgFolder"."name" = "concedent"."organizationName"
        WHERE
            NOT EXISTS (
                SELECT
                    1
                FROM
                    "concedent_root_folders" "crf"
                WHERE
                    "crf"."concedentOrganizationId" = "concedent"."organizationId"
            )
            AND NOT EXISTS (
                SELECT
                    1
                FROM
                    "folder" AS "existing"
                WHERE
                    "existing"."parentFolderId" = "orgFolder"."id"
                    AND "existing"."name" = 'Годишни отчети'
            )
    )
INSERT INTO
    "folder" (
        "id",
        "name",
        "parentFolderId",
        "type",
        "isPublic",
        "createdByUserId",
        "updatedByUserId"
    )
SELECT
    gen_random_uuid(),
    'Годишни отчети',
    "orgFolderId",
    'system'::"FolderType",
    FALSE,
    "createdByUserId",
    "updatedByUserId"
FROM
    "target";

-- 4. Folder access for the "Годишни отчети" folder
WITH
    "target" AS (
        SELECT
            "concedent"."organizationId" AS "organizationId",
            "annualFolder"."id" AS "folderId"
        FROM
            "concedent"
            JOIN "folder" AS "root" ON "root"."parentFolderId" IS NULL
            AND "root"."type" = 'system'::"FolderType"
            AND "root"."name" = CASE "concedent"."concedentType"
                WHEN 'state' THEN 'Държавни концесии'
                WHEN 'municipal' THEN 'Общински концесии'
            END
            JOIN "folder" AS "orgFolder" ON "orgFolder"."parentFolderId" = "root"."id"
            AND "orgFolder"."name" = "concedent"."organizationName"
            JOIN "folder" AS "annualFolder" ON "annualFolder"."parentFolderId" = "orgFolder"."id"
            AND "annualFolder"."name" = 'Годишни отчети'
        WHERE
            NOT EXISTS (
                SELECT
                    1
                FROM
                    "concedent_root_folders" "crf"
                WHERE
                    "crf"."concedentOrganizationId" = "concedent"."organizationId"
            )
            AND NOT EXISTS (
                SELECT
                    1
                FROM
                    "folder_access" AS "existing"
                WHERE
                    "existing"."folderId" = "annualFolder"."id"
                    AND "existing"."organizationId" = "concedent"."organizationId"
            )
    )
INSERT INTO
    "folder_access" ("id", "folderId", "organizationId")
SELECT
    gen_random_uuid(),
    "folderId",
    "organizationId"
FROM
    "target";

-- 5. Register the ConcedentRootFolders row
INSERT INTO
    "concedent_root_folders" (
        "id",
        "concedentOrganizationId",
        "createdByUserId",
        "updatedByUserId"
    )
SELECT
    gen_random_uuid(),
    "concedent"."organizationId",
    "concedent"."createdByUserId",
    "concedent"."updatedByUserId"
FROM
    "concedent"
WHERE
    NOT EXISTS (
        SELECT
            1
        FROM
            "concedent_root_folders" AS "existing"
        WHERE
            "existing"."concedentOrganizationId" = "concedent"."organizationId"
    );

-- 6. Link the organization folder as the concedent's root folder entry
WITH
    "target" AS (
        SELECT
            "crf"."id" AS "concedentRootFoldersId",
            "orgFolder"."id" AS "folderId"
        FROM
            "concedent"
            JOIN "folder" AS "root" ON "root"."parentFolderId" IS NULL
            AND "root"."type" = 'system'::"FolderType"
            AND "root"."name" = CASE "concedent"."concedentType"
                WHEN 'state' THEN 'Държавни концесии'
                WHEN 'municipal' THEN 'Общински концесии'
            END
            JOIN "folder" AS "orgFolder" ON "orgFolder"."parentFolderId" = "root"."id"
            AND "orgFolder"."name" = "concedent"."organizationName"
            JOIN "concedent_root_folders" AS "crf" ON "crf"."concedentOrganizationId" = "concedent"."organizationId"
        WHERE
            NOT EXISTS (
                SELECT
                    1
                FROM
                    "concedent_root_folder_entry" AS "existing"
                WHERE
                    "existing"."concedentRootFoldersId" = "crf"."id"
                    AND "existing"."folderId" = "orgFolder"."id"
            )
    )
INSERT INTO
    "concedent_root_folder_entry" ("id", "concedentRootFoldersId", "folderId")
SELECT
    gen_random_uuid(),
    "concedentRootFoldersId",
    "folderId"
FROM
    "target";

-- Assert every concedent now has a ConcedentRootFolders row. A gap here
-- means a root folder lookup silently failed (e.g. a root folder name
-- mismatch) and needs investigation rather than a silent partial backfill.
DO $$
DECLARE
    "missingCount" integer;
BEGIN
    SELECT count(*) INTO "missingCount"
    FROM "concedent"
    WHERE NOT EXISTS (
        SELECT 1 FROM "concedent_root_folders" "crf"
        JOIN "concedent_root_folder_entry" "entry" ON "entry"."concedentRootFoldersId" = "crf"."id"
        WHERE "crf"."concedentOrganizationId" = "concedent"."organizationId"
    );

    IF "missingCount" > 0 THEN
        RAISE EXCEPTION
            'Backfill incomplete: % concedent(s) still have no concedent_root_folders row after backfill.',
            "missingCount";
    END IF;
END $$;