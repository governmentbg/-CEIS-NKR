-- A repeat procedure has no opening decision of its own: it is opened by the
-- decision that terminated its predecessor (ADR 0039). Until now the terminate
-- use case created an empty opening decision for every repeat, so remove those
-- of every repeat, signed or not, published or not, together with the
-- generated, publication-snapshot and signed document rows they referenced.
-- The stored blobs of those documents stay in storage, unreferenced (a SQL
-- migration cannot dispatch blob deletion); application log entries stay as
-- history. Mirrors deleteProcedureOpeningDecision.
CREATE TEMPORARY TABLE "repeat_opening_decision" AS
SELECT "od"."id", "od"."signedOpeningDecisionDocumentId"
FROM "opening_decision" "od"
JOIN "procedure" "p" ON "p"."id" = "od"."procedureId"
WHERE "p"."repeatOfProcedureId" IS NOT NULL;

CREATE TEMPORARY TABLE "repeat_opening_decision_document_id" AS
SELECT "odd"."documentId" AS "id"
FROM "opening_decision_document" "odd"
WHERE "odd"."openingDecisionId" IN (SELECT "id" FROM "repeat_opening_decision")
UNION
SELECT "odd"."publicationDocumentId"
FROM "opening_decision_document" "odd"
WHERE "odd"."openingDecisionId" IN (SELECT "id" FROM "repeat_opening_decision")
    AND "odd"."publicationDocumentId" IS NOT NULL
UNION
SELECT "rod"."signedOpeningDecisionDocumentId"
FROM "repeat_opening_decision" "rod"
WHERE "rod"."signedOpeningDecisionDocumentId" IS NOT NULL;

DELETE FROM "opening_decision_document"
WHERE "openingDecisionId" IN (SELECT "id" FROM "repeat_opening_decision");

DELETE FROM "opening_decision"
WHERE "id" IN (SELECT "id" FROM "repeat_opening_decision");

DELETE FROM "document"
WHERE "id" IN (SELECT "id" FROM "repeat_opening_decision_document_id");

DO $$
DECLARE
    "remainingCount" integer;
BEGIN
    SELECT count(*) INTO "remainingCount"
    FROM "opening_decision" "od"
    JOIN "procedure" "p" ON "p"."id" = "od"."procedureId"
    WHERE "p"."repeatOfProcedureId" IS NOT NULL;

    IF "remainingCount" > 0 THEN
        RAISE EXCEPTION
            'Cleanup incomplete: % repeat procedure(s) still hold an opening decision.',
            "remainingCount";
    END IF;
END $$;

DROP TABLE "repeat_opening_decision_document_id";
DROP TABLE "repeat_opening_decision";
