ALTER TABLE "procedure_publication" ADD COLUMN "formKey" TEXT;

UPDATE "procedure_publication" AS pp
SET "formKey" = pf."formKey"
FROM "publication_form" AS pf
WHERE pf."id" = pp."publicationFormId";

ALTER TABLE "procedure_publication" ALTER COLUMN "formKey" SET NOT NULL;

DROP INDEX "procedure_publication_procedureId_publicationFormId_key";

CREATE UNIQUE INDEX "procedure_publication_procedureId_formKey_key" ON "procedure_publication"("procedureId", "formKey");
