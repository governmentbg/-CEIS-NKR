-- AlterTable
ALTER TABLE "concession" ADD COLUMN     "concedentName" TEXT;

-- AlterTable
ALTER TABLE "concession_joint_concedent" ADD COLUMN     "concedentName" TEXT;

-- AlterTable
ALTER TABLE "procedure" ADD COLUMN     "concedentName" TEXT;

-- AlterTable
ALTER TABLE "procedure_joint_concedent" ADD COLUMN     "concedentName" TEXT;

-- Backfill (ADR 0038): every procedure, concession and joint-concedent row, in
-- every status, takes the current concedentName of its concedent profile.
UPDATE "procedure" AS "p"
SET "concedentName" = "c"."concedentName"
FROM "concedent" AS "c"
WHERE "c"."organizationId" = "p"."concedentOrganizationId"
AND "p"."concedentName" IS NULL;

UPDATE "concession" AS "cn"
SET "concedentName" = "c"."concedentName"
FROM "concedent" AS "c"
WHERE "c"."organizationId" = "cn"."concedentOrganizationId"
AND "cn"."concedentName" IS NULL;

UPDATE "procedure_joint_concedent" AS "j"
SET "concedentName" = "c"."concedentName"
FROM "concedent" AS "c"
WHERE "c"."organizationId" = "j"."organizationId"
AND "j"."concedentName" IS NULL;

UPDATE "concession_joint_concedent" AS "j"
SET "concedentName" = "c"."concedentName"
FROM "concedent" AS "c"
WHERE "c"."organizationId" = "j"."organizationId"
AND "j"."concedentName" IS NULL;

DO $$
DECLARE
    "missingCount" integer;
BEGIN
    SELECT
        (SELECT count(*) FROM "procedure" WHERE "concedentName" IS NULL)
        + (SELECT count(*) FROM "concession" WHERE "concedentName" IS NULL)
        + (SELECT count(*) FROM "procedure_joint_concedent" WHERE "concedentName" IS NULL)
        + (SELECT count(*) FROM "concession_joint_concedent" WHERE "concedentName" IS NULL)
    INTO "missingCount";

    IF "missingCount" > 0 THEN
        RAISE EXCEPTION
            'Backfill incomplete: % procedure, concession or joint-concedent row(s) have no concedent profile to take a concedentName from.',
            "missingCount";
    END IF;
END $$;
