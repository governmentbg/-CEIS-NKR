-- Data backfill for the removal of organizationModeratorRole and
-- systemAdministratorRole (src/building-blocks/infrastructure/authorization/permissions.ts):
-- system_administrator -> system_global_administrator,
-- organization_moderator -> organization_officer.
--
-- employee.role / invitation.role hold a comma-separated list of role names
-- (see roles.join(",") in update-employee-roles.ts) with no enum/FK backing
-- them, so a row already assigned both the old and new role must collapse to
-- a single occurrence of the new role rather than a duplicate. The subquery
-- below maps each token, then groups by the mapped value keeping the lowest
-- original ordinal so token order in the column is preserved.

UPDATE "employee" AS "e"
SET "role" = (
    SELECT string_agg("mapped"."role", ',' ORDER BY "mapped"."firstOrdinal")
    FROM (
        SELECT
            "role",
            min("ordinal") AS "firstOrdinal"
        FROM (
            SELECT
                "ordinal",
                CASE "token"
                    WHEN 'system_administrator' THEN 'system_global_administrator'
                    WHEN 'organization_moderator' THEN 'organization_officer'
                    ELSE "token"
                END AS "role"
            FROM unnest(string_to_array("e"."role", ',')) WITH ORDINALITY AS "t"("token", "ordinal")
        ) AS "renamed"
        GROUP BY "role"
    ) AS "mapped"
)
WHERE "e"."role" ~ '(^|,)(system_administrator|organization_moderator)(,|$)';

UPDATE "invitation" AS "i"
SET "role" = (
    SELECT string_agg("mapped"."role", ',' ORDER BY "mapped"."firstOrdinal")
    FROM (
        SELECT
            "role",
            min("ordinal") AS "firstOrdinal"
        FROM (
            SELECT
                "ordinal",
                CASE "token"
                    WHEN 'system_administrator' THEN 'system_global_administrator'
                    WHEN 'organization_moderator' THEN 'organization_officer'
                    ELSE "token"
                END AS "role"
            FROM unnest(string_to_array("i"."role", ',')) WITH ORDINALITY AS "t"("token", "ordinal")
        ) AS "renamed"
        GROUP BY "role"
    ) AS "mapped"
)
WHERE "i"."role" IS NOT NULL
    AND "i"."role" ~ '(^|,)(system_administrator|organization_moderator)(,|$)';

-- Assert no employee/invitation row still references a removed role name.
DO $$
DECLARE
    "remainingCount" integer;
BEGIN
    SELECT
        (SELECT count(*) FROM "employee" WHERE "role" ~ '(^|,)(system_administrator|organization_moderator)(,|$)')
        + (SELECT count(*) FROM "invitation" WHERE "role" ~ '(^|,)(system_administrator|organization_moderator)(,|$)')
    INTO "remainingCount";

    IF "remainingCount" > 0 THEN
        RAISE EXCEPTION
            'Role rename incomplete: % employee/invitation row(s) still reference a removed role after the backfill.',
            "remainingCount";
    END IF;
END $$;
