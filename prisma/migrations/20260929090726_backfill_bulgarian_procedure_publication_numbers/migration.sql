-- This is an empty migration.

-- The registry-wide counter every Bulgarian notice's minted publication number
-- draws from now numbers procedure notices as well as concession notices — see
-- docs/adr/0013-concession-amendment-publication-forms.md, "Every Bulgarian
-- notice mints its own publication number", extended 2026-09-29. Its row is
-- renamed from the concession-only "concession-publication" to
-- "bulgarian-notice-publication" (bulgarianNoticePublicationNumberSequenceName)
-- so the one F-XXXXXX series continues unbroken under the new key, and every
-- already-published Bulgarian procedure notice is backfilled from it.
UPDATE "publication_number_sequence"
SET "name" = 'bulgarian-notice-publication'
WHERE "name" = 'concession-publication';

INSERT INTO "publication_number_sequence" ("name", "value")
VALUES ('bulgarian-notice-publication', 0)
ON CONFLICT ("name") DO NOTHING;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM "publication_number_sequence"
        WHERE "name" = 'concession-publication'
    ) THEN
        RAISE EXCEPTION
            'Counter rename incomplete: the retired "concession-publication" row still exists.';
    END IF;
END $$;

-- Assigns values in ascending publishedAt order so the backfilled sequence
-- reads roughly chronological, in the "F-XXXXXX" shape
-- (formatMintedPublicationNumber) — a literal marker plus the counter value,
-- zero-padded to a minimum of six digits. No procedure form is internal-only,
-- so every published 'bg:' row is a public notice.
WITH "locked_sequence" AS (
    SELECT "value" FROM "publication_number_sequence"
    WHERE "name" = 'bulgarian-notice-publication'
    FOR UPDATE
),
"backfill_targets" AS (
    SELECT
        "id",
        (SELECT "value" FROM "locked_sequence") + row_number() OVER (
            ORDER BY "publishedAt" ASC NULLS LAST, "createdAt" ASC
        ) AS "sequenceValue"
    FROM "procedure_publication"
    WHERE "formKey" LIKE 'bg:%'
        AND "status" = 'published'::"PublicationFormStatus"
        AND "publicationNumber" IS NULL
),
"minted" AS (
    UPDATE "procedure_publication" AS "publication"
    SET "publicationNumber" = 'F-' || lpad(
        "backfill_targets"."sequenceValue"::text,
        greatest(6, length("backfill_targets"."sequenceValue"::text)),
        '0'
    )
    FROM "backfill_targets"
    WHERE "publication"."id" = "backfill_targets"."id"
    RETURNING 1
)
UPDATE "publication_number_sequence"
SET "value" = "value" + (SELECT count(*) FROM "minted")
WHERE "name" = 'bulgarian-notice-publication';

-- Assert no published Bulgarian procedure notice is left without a
-- publication number. A gap here means a row this backfill should have
-- reached was missed, which needs investigation rather than a silent partial
-- backfill.
DO $$
DECLARE
    "missingCount" integer;
BEGIN
    SELECT count(*) INTO "missingCount"
    FROM "procedure_publication"
    WHERE "formKey" LIKE 'bg:%'
        AND "status" = 'published'::"PublicationFormStatus"
        AND "publicationNumber" IS NULL;

    IF "missingCount" > 0 THEN
        RAISE EXCEPTION
            'Backfill incomplete: % published Bulgarian procedure notice(s) still carry no publication number.',
            "missingCount";
    END IF;
END $$;
