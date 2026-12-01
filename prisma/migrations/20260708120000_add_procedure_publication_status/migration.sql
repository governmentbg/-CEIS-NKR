ALTER TABLE "procedure_publication" ADD COLUMN "status" "PublicationFormStatus" NOT NULL DEFAULT 'draft';

UPDATE "procedure_publication"
SET "status" = "publication_form"."status"
FROM "publication_form"
WHERE "publication_form"."id" = "procedure_publication"."publicationFormId"
  AND "procedure_publication"."status" <> "publication_form"."status";
