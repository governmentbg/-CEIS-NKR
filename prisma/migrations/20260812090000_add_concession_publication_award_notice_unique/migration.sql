-- At most one award notice per concession, while future kinds -- corrigendum,
-- amendment, termination, completion -- stay unbounded under the filter. This is
-- what "one notice per concession for its whole life" is enforced by, rather than
-- a property of the code that happens to hold. Prisma cannot express a
-- WHERE-filtered unique in the schema, so it is created manually here. See
-- docs/adr/0008-concession-publication-forms.md.
CREATE UNIQUE INDEX "concession_publication_award_notice_key"
    ON "concession_publication" ("concessionId")
    WHERE "kind" = 'AWARD_NOTICE';
