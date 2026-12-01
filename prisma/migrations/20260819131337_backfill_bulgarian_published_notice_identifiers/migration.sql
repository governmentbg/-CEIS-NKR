-- Backfill the notice identifier of Bulgarian notices published before the
-- provider minted one (docs/adr/0011-bulgarian-procedure-corrigendum.md, "A
-- published Bulgarian notice gets a v4 UUID, minted by the provider at submit").
--
-- The registry is the publisher of these notices, so nobody outside it knows
-- them by any identifier: assigning one now changes no published fact, and it is
-- what lets a corrigendum state which publication it corrects. Without it such a
-- notice is published but unreferenceable, and a corrigendum of it is refused.
--
-- Only the submission attempt is stamped. `procedure_publication.noticeIdentifier`
-- is module-owned state a building-block backfill must not reach into, and it
-- needs no backfill: the corrigendum path already falls back to reading the
-- identity off the published submission exactly for publications from before the
-- stamp existed.
--
-- gen_random_uuid() emits a version-4 UUID, the same shape
-- `createNoticeIdentifier()` mints (PostgreSQL 13+ provides it without pgcrypto).
UPDATE "publication_form_submission" AS "submission"
SET "externalId" = gen_random_uuid()::text
FROM "publication_form" AS "form"
WHERE "form"."id" = "submission"."publicationFormId"
    AND "form"."kind" = 'bg_national'::"PublicationFormKind"
    AND "submission"."status" = 'published'::"PublicationFormSubmissionStatus"
    AND "submission"."externalId" IS NULL;

-- Assert no published Bulgarian submission is left without an identifier. A gap
-- here means the register still holds a published notice no corrigendum can
-- reference, which needs investigation rather than a silent partial backfill.
DO $$
DECLARE
    "missingCount" integer;
BEGIN
    SELECT count(*) INTO "missingCount"
    FROM "publication_form_submission" "submission"
    JOIN "publication_form" "form" ON "form"."id" = "submission"."publicationFormId"
    WHERE "form"."kind" = 'bg_national'::"PublicationFormKind"
        AND "submission"."status" = 'published'::"PublicationFormSubmissionStatus"
        AND "submission"."externalId" IS NULL;

    IF "missingCount" > 0 THEN
        RAISE EXCEPTION
            'Backfill incomplete: % published Bulgarian submission(s) still carry no notice identifier.',
            "missingCount";
    END IF;
END $$;
