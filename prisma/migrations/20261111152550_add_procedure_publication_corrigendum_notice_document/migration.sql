-- AlterTable
ALTER TABLE "procedure_publication" ADD COLUMN     "amendmentDecisionId" UUID,
ADD COLUMN     "corrigendumNoticeDocumentId" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "procedure_publication_corrigendumNoticeDocumentId_key" ON "procedure_publication"("corrigendumNoticeDocumentId");

-- CreateIndex
CREATE UNIQUE INDEX "procedure_publication_amendmentDecisionId_key" ON "procedure_publication"("amendmentDecisionId");

-- AddForeignKey
ALTER TABLE "procedure_publication" ADD CONSTRAINT "procedure_publication_corrigendumNoticeDocumentId_fkey" FOREIGN KEY ("corrigendumNoticeDocumentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_publication" ADD CONSTRAINT "procedure_publication_amendmentDecisionId_fkey" FOREIGN KEY ("amendmentDecisionId") REFERENCES "amendment_decision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Data migration (docs/adr/0036-bg-procedure-corrigendum-notice-document.md,
-- "Already published corrigenda get the correction notice").
--
-- Apply-back moves each applied amendment's published corrigendum and its signed
-- decision onto the original, and amendments run one at a time, so within one
-- original procedure the n-th published below-threshold corrigendum (by
-- publication) belongs to the n-th signed amendment decision (by creation).
-- Pairs are written only where the two counts agree; any other procedure is
-- left unpaired and reported below, because a wrong pair would print another
-- decision's documentation changes in the correction notice. Corrigenda
-- migrated from the legacy register are out of scope and are not counted.
CREATE TEMPORARY TABLE "adr0036_corrigendum" AS
SELECT
    "pp"."id",
    "pp"."procedureId",
    row_number() OVER (
        PARTITION BY "pp"."procedureId"
        ORDER BY "pp"."publishedAt" NULLS LAST, "pp"."createdAt", "pp"."id"
    ) AS "position"
FROM "procedure_publication" "pp"
JOIN "procedure" "p" ON "p"."id" = "pp"."procedureId"
JOIN "publication_form" "pf" ON "pf"."id" = "pp"."publicationFormId"
WHERE "pp"."kind" = 'CORRIGENDUM'::"ProcedurePublicationKind"
  AND "pp"."formKey" = 'bg:bgp001'
  AND "pp"."status" = 'published'::"PublicationFormStatus"
  AND "pp"."amendmentDecisionId" IS NULL
  AND "p"."amendmentOfProcedureId" IS NULL
  AND "pf"."isMigrated" = false;

CREATE TEMPORARY TABLE "adr0036_decision" AS
SELECT
    "ad"."id",
    "ad"."procedureId",
    row_number() OVER (
        PARTITION BY "ad"."procedureId"
        ORDER BY "ad"."createdAt", "ad"."id"
    ) AS "position"
FROM "amendment_decision" "ad"
WHERE "ad"."status" = 'SIGNED'::"AmendmentDecisionStatus"
  AND "ad"."procedureId" IN (SELECT "procedureId" FROM "adr0036_corrigendum")
  AND NOT EXISTS (
      SELECT 1 FROM "procedure_publication" "linked"
      WHERE "linked"."amendmentDecisionId" = "ad"."id"
  );

CREATE TEMPORARY TABLE "adr0036_pairable_procedure" AS
SELECT "c"."procedureId"
FROM (
    SELECT "procedureId", count(*) AS "corrigendumCount"
    FROM "adr0036_corrigendum"
    GROUP BY "procedureId"
) "c"
JOIN (
    SELECT "procedureId", count(*) AS "decisionCount"
    FROM "adr0036_decision"
    GROUP BY "procedureId"
) "d" ON "d"."procedureId" = "c"."procedureId"
WHERE "c"."corrigendumCount" = "d"."decisionCount";

DO $$
DECLARE
    "unpaired" record;
BEGIN
    FOR "unpaired" IN
        SELECT
            "c"."procedureId",
            count(*) AS "corrigendumCount",
            (
                SELECT count(*) FROM "adr0036_decision" "d"
                WHERE "d"."procedureId" = "c"."procedureId"
            ) AS "decisionCount"
        FROM "adr0036_corrigendum" "c"
        WHERE "c"."procedureId" NOT IN (
            SELECT "procedureId" FROM "adr0036_pairable_procedure"
        )
        GROUP BY "c"."procedureId"
        ORDER BY "c"."procedureId"
    LOOP
        RAISE NOTICE
            'ADR 0036: procedure % left unpaired: % published corrigenda, % signed amendment decisions. Pair them by hand.',
            "unpaired"."procedureId",
            "unpaired"."corrigendumCount",
            "unpaired"."decisionCount";
    END LOOP;
END $$;

UPDATE "procedure_publication" "pp"
SET "amendmentDecisionId" = "d"."id",
    "updatedAt" = now()
FROM "adr0036_corrigendum" "c"
JOIN "adr0036_decision" "d"
  ON "d"."procedureId" = "c"."procedureId"
 AND "d"."position" = "c"."position"
WHERE "pp"."id" = "c"."id"
  AND "c"."procedureId" IN (
      SELECT "procedureId" FROM "adr0036_pairable_procedure"
  );

DO $$
DECLARE
    "missingPairs" integer;
BEGIN
    SELECT count(*) INTO "missingPairs"
    FROM "adr0036_corrigendum" "c"
    JOIN "procedure_publication" "pp" ON "pp"."id" = "c"."id"
    WHERE "c"."procedureId" IN (
        SELECT "procedureId" FROM "adr0036_pairable_procedure"
    )
      AND "pp"."amendmentDecisionId" IS NULL;

    IF "missingPairs" > 0 THEN
        RAISE EXCEPTION
            'Backfill incomplete: % corrigenda of pairable procedures have no amendment decision.',
            "missingPairs";
    END IF;
END $$;

DROP TABLE "adr0036_pairable_procedure";
DROP TABLE "adr0036_decision";
DROP TABLE "adr0036_corrigendum";
