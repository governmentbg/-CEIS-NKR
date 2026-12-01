-- Deleting a draft is a soft delete to DELETED, and only a draft can be
-- deleted, so an Приложение № 4 draft still without a subject must be able to
-- reach DELETED too. See docs/adr/0023-zk-annex4-exception-concessions.md.
ALTER TABLE "concession" DROP CONSTRAINT "concession_subject_type_check";

ALTER TABLE "concession" ADD CONSTRAINT "concession_subject_type_check" CHECK (
    "concessionSubjectType" IS NOT NULL
    OR ("origin" = 'ANNEX_4_EXCEPTION' AND "status" IN ('DRAFT', 'DELETED'))
);
