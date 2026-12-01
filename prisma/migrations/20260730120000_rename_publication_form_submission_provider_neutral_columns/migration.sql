-- Renames the four TED-named columns to provider-neutral names so a second
-- publication form family (bg_national) can store its own identity here.
-- These are RENAMEs, never drop-and-add: the columns hold the published
-- identity of every existing notice.
ALTER TABLE "publication_form_submission" RENAME COLUMN "generatedXml" TO "serializedOutput";
ALTER TABLE "publication_form_submission" RENAME COLUMN "tedSubmissionId" TO "externalId";
ALTER TABLE "publication_form_submission" RENAME COLUMN "tedResponse" TO "providerResponse";
ALTER TABLE "publication_form_submission" RENAME COLUMN "tedPublishedNo" TO "externalPublicationNumber";
