-- AlterTable
ALTER TABLE "concession" ADD COLUMN     "hasLegacyProcedureSubject" BOOLEAN NOT NULL DEFAULT false;

-- A procedure-born draft carried over from the previous registry with a legacy
-- subject is loaded without one and chooses a current subject in its basic
-- data, as an Приложение № 4 draft does. Only the migration sets
-- "hasLegacyProcedureSubject". See docs/adr/0027-legacy-data-migration.md.
ALTER TABLE "concession" DROP CONSTRAINT "concession_subject_type_check";

ALTER TABLE "concession" ADD CONSTRAINT "concession_subject_type_check" CHECK (
    "concessionSubjectType" IS NOT NULL
    OR (
        ("origin" = 'ANNEX_4_EXCEPTION' OR "hasLegacyProcedureSubject")
        AND "status" IN ('DRAFT', 'DELETED')
    )
);
