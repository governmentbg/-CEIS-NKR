CREATE TYPE "PublicationFormKind" AS ENUM ('eforms_ted', 'bg_national');

CREATE TYPE "PublicationFormStatus" AS ENUM ('draft', 'ready_to_submit', 'submitting', 'published');

CREATE TYPE "PublicationFormSubmissionStatus" AS ENUM ('validating', 'validation_failed', 'submitting', 'submitted', 'publishing', 'published', 'rejected', 'failed');

CREATE TABLE "publication_form" (
    "id"              UUID NOT NULL,
    "formKey"         TEXT NOT NULL,
    "kind"            "PublicationFormKind" NOT NULL,
    "providerVersion" TEXT NOT NULL,
    "status"          "PublicationFormStatus" NOT NULL DEFAULT 'draft',
    "answers"         JSONB NOT NULL,
    "createdAt"       TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId" UUID NOT NULL,
    "updatedAt"       TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId" UUID NOT NULL,

    CONSTRAINT "publication_form_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "publication_form_formKey_idx" ON "publication_form"("formKey");

CREATE TABLE "publication_form_submission" (
    "id"                UUID NOT NULL,
    "publicationFormId" UUID NOT NULL,
    "attempt"           INTEGER NOT NULL,
    "status"            "PublicationFormSubmissionStatus" NOT NULL DEFAULT 'validating',
    "providerVersion"   TEXT NOT NULL,
    "submittedAnswers"  JSONB NOT NULL,
    "validationReport"  JSONB,
    "generatedXml"      TEXT,
    "tedSubmissionId"   TEXT,
    "tedResponse"       JSONB,
    "tedPublishedNo"    TEXT,
    "createdAt"         TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdByUserId"   UUID NOT NULL,
    "updatedAt"         TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedByUserId"   UUID NOT NULL,

    CONSTRAINT "publication_form_submission_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "publication_form_submission_publicationFormId_attempt_key" ON "publication_form_submission"("publicationFormId", "attempt");

CREATE INDEX "publication_form_submission_publicationFormId_idx" ON "publication_form_submission"("publicationFormId");

ALTER TABLE "publication_form_submission" ADD CONSTRAINT "publication_form_submission_publicationFormId_fkey"
    FOREIGN KEY ("publicationFormId")
    REFERENCES "publication_form"("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;
