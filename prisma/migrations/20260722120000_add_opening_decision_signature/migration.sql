-- AlterTable
ALTER TABLE "opening_decision" ADD COLUMN "signedOpeningDecisionDocumentId" UUID;
ALTER TABLE "opening_decision" ADD COLUMN "decisionNumber" TEXT;
ALTER TABLE "opening_decision" ADD COLUMN "decisionDate" TIMESTAMPTZ(3);
