-- AlterTable
ALTER TABLE "concession" ADD COLUMN     "initialContractDurationMonths" INTEGER;

-- A ЗК concession that opened before the initial term was recorded keeps its
-- current term as the initial one: the history between them is not
-- reconstructed (docs/adr/0040-concession-term-extension-limit.md).
UPDATE "concession"
SET "initialContractDurationMonths" = "contractDurationMonths"
WHERE "law" = 'ZK'
    AND "status" IN ('OPEN', 'TERMINATED')
    AND "amendmentOfConcessionId" IS NULL
    AND "initialContractDurationMonths" IS NULL;

-- An amendment carries its original's initial term, as createAmendment copies it.
UPDATE "concession" AS amendment
SET "initialContractDurationMonths" = original."initialContractDurationMonths"
FROM "concession" AS original
WHERE amendment."amendmentOfConcessionId" = original."id"
    AND original."law" = 'ZK'
    AND amendment."initialContractDurationMonths" IS NULL;

DO $$
DECLARE
    failing text;
BEGIN
    SELECT string_agg(original."id"::text, ', ') INTO failing
    FROM "concession" AS original
    LEFT JOIN "concession" AS amendment
        ON amendment."amendmentOfConcessionId" = original."id"
    WHERE original."law" = 'ZK'
        AND original."status" IN ('OPEN', 'TERMINATED')
        AND original."amendmentOfConcessionId" IS NULL
        AND original."contractDurationMonths" IS NOT NULL
        AND (
            original."initialContractDurationMonths" IS NULL
            OR (
                amendment."id" IS NOT NULL
                AND amendment."initialContractDurationMonths" IS DISTINCT FROM original."initialContractDurationMonths"
            )
        );

    IF failing IS NOT NULL THEN
        RAISE EXCEPTION 'ЗК concessions left without an initial contract term: %.', failing;
    END IF;
END $$;
