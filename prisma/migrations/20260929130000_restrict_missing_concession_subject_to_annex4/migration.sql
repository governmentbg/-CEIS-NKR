-- Only a concession created under Приложение № 4 starts without a subject, so
-- the null is confined to its drafts rather than to every draft: a
-- procedure-born concession copies its subject and a special-law one derives
-- it from the law. See docs/adr/0023-zk-annex4-exception-concessions.md.
ALTER TABLE "concession" DROP CONSTRAINT "concession_subject_type_check";

ALTER TABLE "concession" ADD CONSTRAINT "concession_subject_type_check" CHECK (
    "concessionSubjectType" IS NOT NULL
    OR ("origin" = 'ANNEX_4_EXCEPTION' AND "status" = 'DRAFT')
);
