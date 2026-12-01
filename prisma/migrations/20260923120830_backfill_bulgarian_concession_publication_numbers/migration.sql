-- Backfill `publicationNumber` for every already-published Bulgarian
-- concession notice — see
-- docs/adr/0013-concession-amendment-publication-forms.md, "Every Bulgarian
-- notice mints its own publication number": no Bulgarian provider has ever
-- returned one, and the register now mints its own going forward. There is
-- nothing to reconstruct here, only a fresh mint applied to rows that already
-- exist and were never destroyed by apply-back (`ConcessionPublication` ->
-- `Concession` is `onDelete: Restrict`).
--
-- Draws from and advances the same "concession-publication" counter row the
-- application mints from thereafter
-- (publication-form-published-open-concession.ts,
-- concessionPublicationNumberSequenceName), so a value assigned here and one
-- minted later can never collide or repeat. The counter row is created here
-- if the application has not minted from it yet.
INSERT INTO "publication_number_sequence" ("name", "value")
VALUES ('concession-publication', 0)
ON CONFLICT ("name") DO NOTHING;

-- Assigns values in ascending publishedAt order so the backfilled sequence
-- reads roughly chronological, matching the "F-XXXXXX" shape
-- (ConcessionPublication.formatMintedPublicationNumber) — a literal marker
-- plus the counter value, zero-padded to a minimum of six digits.
WITH "locked_sequence" AS (
    SELECT "value" FROM "publication_number_sequence"
    WHERE "name" = 'concession-publication'
    FOR UPDATE
),
"backfill_targets" AS (
    SELECT
        "id",
        (SELECT "value" FROM "locked_sequence") + row_number() OVER (
            ORDER BY "publishedAt" ASC NULLS LAST, "createdAt" ASC
        ) AS "sequenceValue"
    FROM "concession_publication"
    WHERE "formKey" LIKE 'bg:%'
        -- ЗПБ/ЗВ lot Формуляри publish nowhere and are never shown to the
        -- public (internal-only-form-keys.ts), so they must never receive a
        -- public publication number, even though they share the 'bg:' prefix.
        AND "formKey" NOT IN (
            'bg:zpb-open-concession-lot',
            'bg:zv-open-concession-lot'
        )
        AND "status" = 'published'::"PublicationFormStatus"
        AND "publicationNumber" IS NULL
),
"minted" AS (
    UPDATE "concession_publication" AS "publication"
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
WHERE "name" = 'concession-publication';

-- Assert no published Bulgarian notice is left without a publication number.
-- A gap here means a row this backfill should have reached was missed, which
-- needs investigation rather than a silent partial backfill.
DO $$
DECLARE
    "missingCount" integer;
BEGIN
    SELECT count(*) INTO "missingCount"
    FROM "concession_publication"
    WHERE "formKey" LIKE 'bg:%'
        AND "formKey" NOT IN (
            'bg:zpb-open-concession-lot',
            'bg:zv-open-concession-lot'
        )
        AND "status" = 'published'::"PublicationFormStatus"
        AND "publicationNumber" IS NULL;

    IF "missingCount" > 0 THEN
        RAISE EXCEPTION
            'Backfill incomplete: % published Bulgarian concession notice(s) still carry no publication number.',
            "missingCount";
    END IF;
END $$;
