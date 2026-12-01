-- Backfill "Планове за действие за общински концесии" system folder for
-- municipal concedents created before this folder existed. Mirrors the
-- municipal-only branch of ConcedentCreatedCreateFolderStructure.
-- Abort if a municipal concedent's organization folder cannot be resolved
-- unambiguously: either it is missing (base folder structure never
-- finished, e.g. a stuck async handler), or its organizationName collides
-- with another municipal concedent's, which folder identity here (resolved
-- by parentFolderId + name, with no DB uniqueness constraint) cannot tell
-- apart.
DO $$
DECLARE
    "unresolvedConcedentCount" integer;
BEGIN
    SELECT count(*) INTO "unresolvedConcedentCount"
    FROM "concedent" "c"
    WHERE "c"."concedentType" = 'municipal'::"ConcedentType"
    AND (
        SELECT count(*)
        FROM "folder" "root"
        JOIN "folder" "orgFolder" ON "orgFolder"."parentFolderId" = "root"."id"
            AND "orgFolder"."name" = "c"."organizationName"
        WHERE "root"."parentFolderId" IS NULL
        AND "root"."type" = 'system'::"FolderType"
        AND "root"."name" = 'Общински концесии'
    ) <> 1;

    IF "unresolvedConcedentCount" > 0 THEN
        RAISE EXCEPTION
            'Backfill aborted: % municipal concedent(s) have zero or more than one matching organization folder; resolve the missing folder or naming collision manually before re-running.',
            "unresolvedConcedentCount";
    END IF;
END $$;

-- Reject a pre-existing child folder named "Планове за действие за общински
-- концесии" that is not exactly one public system folder. Folder identity
-- here is resolved by parentFolderId + name (no DB uniqueness constraint), so
-- a private or non-system folder with this name must not be silently
-- accepted as the action plans folder, and must not cause the insert below
-- to be silently skipped.
DO $$
DECLARE
    "invalidActionPlansFolderCount" integer;
BEGIN
    SELECT count(*) INTO "invalidActionPlansFolderCount"
    FROM "concedent" "c"
    JOIN "folder" "root" ON "root"."parentFolderId" IS NULL
        AND "root"."type" = 'system'::"FolderType"
        AND "root"."name" = 'Общински концесии'
    JOIN "folder" "orgFolder" ON "orgFolder"."parentFolderId" = "root"."id"
        AND "orgFolder"."name" = "c"."organizationName"
    WHERE "c"."concedentType" = 'municipal'::"ConcedentType"
    AND EXISTS (
        SELECT 1
        FROM "folder" "existing"
        WHERE "existing"."parentFolderId" = "orgFolder"."id"
        AND "existing"."name" = 'Планове за действие за общински концесии'
    )
    AND (
        SELECT count(*)
        FROM "folder" "existing"
        WHERE "existing"."parentFolderId" = "orgFolder"."id"
        AND "existing"."name" = 'Планове за действие за общински концесии'
        AND "existing"."type" = 'system'::"FolderType"
        AND "existing"."isPublic" = TRUE
    ) <> 1;

    IF "invalidActionPlansFolderCount" > 0 THEN
        RAISE EXCEPTION
            'Backfill aborted: % municipal concedent(s) have a pre-existing child folder named ''Планове за действие за общински концесии'' that is not exactly one public system folder; resolve manually before re-running.',
            "invalidActionPlansFolderCount";
    END IF;
END $$;

-- 1. "Планове за действие за общински концесии" child folder under each
-- municipal concedent's organization folder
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
            AND "root"."name" = 'Общински концесии'
            JOIN "folder" AS "orgFolder" ON "orgFolder"."parentFolderId" = "root"."id"
            AND "orgFolder"."name" = "concedent"."organizationName"
        WHERE
            "concedent"."concedentType" = 'municipal'::"ConcedentType"
            AND NOT EXISTS (
                SELECT
                    1
                FROM
                    "folder" AS "existing"
                WHERE
                    "existing"."parentFolderId" = "orgFolder"."id"
                    AND "existing"."name" = 'Планове за действие за общински концесии'
                    AND "existing"."type" = 'system'::"FolderType"
                    AND "existing"."isPublic" = TRUE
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
    'Планове за действие за общински концесии',
    "orgFolderId",
    'system'::"FolderType",
    TRUE,
    "createdByUserId",
    "updatedByUserId"
FROM
    "target";

-- 2. Folder access for the new folder, granted to the concedent's organization
WITH
    "target" AS (
        SELECT
            "concedent"."organizationId" AS "organizationId",
            "actionPlansFolder"."id" AS "folderId"
        FROM
            "concedent"
            JOIN "folder" AS "root" ON "root"."parentFolderId" IS NULL
            AND "root"."type" = 'system'::"FolderType"
            AND "root"."name" = 'Общински концесии'
            JOIN "folder" AS "orgFolder" ON "orgFolder"."parentFolderId" = "root"."id"
            AND "orgFolder"."name" = "concedent"."organizationName"
            JOIN "folder" AS "actionPlansFolder" ON "actionPlansFolder"."parentFolderId" = "orgFolder"."id"
            AND "actionPlansFolder"."name" = 'Планове за действие за общински концесии'
        WHERE
            "concedent"."concedentType" = 'municipal'::"ConcedentType"
            AND NOT EXISTS (
                SELECT
                    1
                FROM
                    "folder_access" AS "existing"
                WHERE
                    "existing"."folderId" = "actionPlansFolder"."id"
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

-- Assert every municipal concedent now has the action plans folder under
-- its organization folder. A gap here means something silently failed and
-- needs investigation rather than a silent partial backfill.
DO $$
DECLARE
    "missingCount" integer;
BEGIN
    SELECT count(*) INTO "missingCount"
    FROM "concedent" "c"
    WHERE "c"."concedentType" = 'municipal'::"ConcedentType"
    AND NOT EXISTS (
        SELECT 1
        FROM "folder" "root"
        JOIN "folder" "orgFolder" ON "orgFolder"."parentFolderId" = "root"."id"
            AND "orgFolder"."name" = "c"."organizationName"
        JOIN "folder" "actionPlansFolder" ON "actionPlansFolder"."parentFolderId" = "orgFolder"."id"
            AND "actionPlansFolder"."name" = 'Планове за действие за общински концесии'
            AND "actionPlansFolder"."type" = 'system'::"FolderType"
            AND "actionPlansFolder"."isPublic" = TRUE
        WHERE "root"."parentFolderId" IS NULL
        AND "root"."type" = 'system'::"FolderType"
        AND "root"."name" = 'Общински концесии'
    );

    IF "missingCount" > 0 THEN
        RAISE EXCEPTION
            'Backfill incomplete: % municipal concedent(s) still have no action plans folder after backfill.',
            "missingCount";
    END IF;
END $$;
