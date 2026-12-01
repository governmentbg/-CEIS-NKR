-- CreateEnum
CREATE TYPE "AwardedParticipantRank" AS ENUM ('FIRST_RANKED', 'SECOND_RANKED', 'OTHER');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ConcessionSubjectKind" ADD VALUE 'LEGACY_USE_ZK_2018';
ALTER TYPE "ConcessionSubjectKind" ADD VALUE 'LEGACY_CONSTRUCTION_ZK_2006';
ALTER TYPE "ConcessionSubjectKind" ADD VALUE 'LEGACY_SERVICES_ZK_2006';
ALTER TYPE "ConcessionSubjectKind" ADD VALUE 'LEGACY_SPECIAL_USE_STATE_PROPERTY_ZK_1995';
ALTER TYPE "ConcessionSubjectKind" ADD VALUE 'LEGACY_SPECIAL_USE_MUNICIPAL_PROPERTY_ZOS';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ConcessionSubjectType" ADD VALUE 'LEGACY_USE_ZK_2018';
ALTER TYPE "ConcessionSubjectType" ADD VALUE 'LEGACY_CONSTRUCTION_ZK_2006';
ALTER TYPE "ConcessionSubjectType" ADD VALUE 'LEGACY_SERVICES_ZK_2006';
ALTER TYPE "ConcessionSubjectType" ADD VALUE 'LEGACY_SPECIAL_USE_STATE_PROPERTY_ZK_1995';
ALTER TYPE "ConcessionSubjectType" ADD VALUE 'LEGACY_SPECIAL_USE_MUNICIPAL_PROPERTY_ZOS';

-- AlterTable
ALTER TABLE "concession" ADD COLUMN     "awardedParticipantRank" "AwardedParticipantRank",
ADD COLUMN     "awardedParticipantRankOtherExplanation" TEXT,
ADD COLUMN     "isMigrated" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "procedure" ADD COLUMN     "isMigrated" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "publication_form" ADD COLUMN     "isMigrated" BOOLEAN NOT NULL DEFAULT false;

-- Backfill «За концесионер е определен» (docs/adr/0027-legacy-data-migration.md).
--
-- 1. ЗК concessions born from a procedure: the kind of the procedure's effective
--    concessionaire-selection decision, by the rule of ADR 0022 and
--    selectEffectiveConcessionaireSelectionDecision — the signed second-ranked
--    decision, otherwise the first-ranked one, otherwise an unsigned
--    second-ranked one.
UPDATE "concession" AS "c"
SET "awardedParticipantRank" = "effective"."kind"::text::"AwardedParticipantRank"
FROM (
    SELECT DISTINCT ON ("d"."procedureId")
        "d"."procedureId",
        "d"."kind"
    FROM "concessionaire_selection_decision" AS "d"
    ORDER BY
        "d"."procedureId",
        CASE
            WHEN "d"."kind" = 'SECOND_RANKED' AND "d"."status" = 'SIGNED' THEN 0
            WHEN "d"."kind" = 'FIRST_RANKED' THEN 1
            ELSE 2
        END
) AS "effective"
WHERE "effective"."procedureId" = "c"."procedureId"
    AND "c"."law" = 'ZK'
    AND "c"."origin" = 'PROCEDURE'
    AND "c"."awardedParticipantRank" IS NULL;

-- 2. ЗВ and ЗУЧК concessions: the answer to `awardedParticipantRank` in their
--    latest submitted award form. Only the two ranks the forms offered so far
--    are recognised; anything else is left unset rather than guessed.
UPDATE "concession" AS "c"
SET "awardedParticipantRank" = CASE "latest"."answer"
        WHEN 'firstRanked' THEN 'FIRST_RANKED'::"AwardedParticipantRank"
        WHEN 'secondRanked' THEN 'SECOND_RANKED'::"AwardedParticipantRank"
    END
FROM (
    SELECT DISTINCT ON ("cp"."concessionId")
        "cp"."concessionId",
        "pf"."answers" -> 'values' ->> 'awardedParticipantRank#0' AS "answer"
    FROM "concession_publication" AS "cp"
        JOIN "publication_form" AS "pf" ON "pf"."id" = "cp"."publicationFormId"
    WHERE "cp"."formKey" IN ('bg:zv-open-concession-lot', 'bg:zuchk-concession-award-notice')
        AND "pf"."status" IN ('submitted', 'published')
    ORDER BY "cp"."concessionId", "pf"."updatedAt" DESC
) AS "latest"
WHERE "latest"."concessionId" = "c"."id"
    AND "c"."law" IN ('ZV', 'ZUCHK')
    AND "c"."awardedParticipantRank" IS NULL
    AND "latest"."answer" IN ('firstRanked', 'secondRanked');

-- 3. An amendment is a copy of its original, which holds the decisions and the
--    publications the two steps above read, so it takes the original's value.
UPDATE "concession" AS "amendment"
SET "awardedParticipantRank" = "original"."awardedParticipantRank"
FROM "concession" AS "original"
WHERE "amendment"."amendmentOfConcessionId" = "original"."id"
    AND "amendment"."awardedParticipantRank" IS NULL
    AND "original"."awardedParticipantRank" IS NOT NULL;

-- Every procedure-born ЗК concession was seeded from an awarded participant,
-- which only an effective selection decision supplies, so each must now hold a
-- rank. A gap means the decision rows are not what the seed saw.
DO $$
DECLARE
    "missingCount" integer;
BEGIN
    SELECT count(*) INTO "missingCount"
    FROM "concession"
    WHERE "law" = 'ZK'
        AND "origin" = 'PROCEDURE'
        AND "amendmentOfConcessionId" IS NULL
        AND "awardedParticipantRank" IS NULL;

    IF "missingCount" > 0 THEN
        RAISE EXCEPTION
            'Backfill incomplete: % procedure-born ЗК concession(s) have no effective concessionaire-selection decision to take awardedParticipantRank from.',
            "missingCount";
    END IF;
END $$;
