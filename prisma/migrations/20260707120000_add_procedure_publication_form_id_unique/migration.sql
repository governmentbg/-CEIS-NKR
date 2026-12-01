DROP INDEX "procedure_publication_publicationFormId_idx";

CREATE UNIQUE INDEX "procedure_publication_publicationFormId_key" ON "procedure_publication"("publicationFormId");
