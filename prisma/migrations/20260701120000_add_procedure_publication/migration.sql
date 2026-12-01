CREATE TABLE "procedure_publication" (
    "id"                UUID NOT NULL,
    "procedureId"       UUID NOT NULL,
    "publicationFormId" UUID NOT NULL,
    "createdAt"         TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId"   UUID NOT NULL,
    "updatedAt"         TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId"   UUID NOT NULL,

    CONSTRAINT "procedure_publication_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "procedure_publication_procedureId_publicationFormId_key" ON "procedure_publication"("procedureId", "publicationFormId");

CREATE INDEX "procedure_publication_publicationFormId_idx" ON "procedure_publication"("publicationFormId");

ALTER TABLE "procedure_publication" ADD CONSTRAINT "procedure_publication_procedureId_fkey"
    FOREIGN KEY ("procedureId")
    REFERENCES "procedure"("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
