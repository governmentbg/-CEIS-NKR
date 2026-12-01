-- The signed amendment decision document id holds a `document` id (the
-- externally signed file attached through the document service), not an
-- `amendment_decision_document` id, so the foreign key is repointed at the
-- table the value actually references.

-- DropForeignKey
ALTER TABLE "amendment_decision" DROP CONSTRAINT "amendment_decision_signedAmendmentDecisionDocumentId_fkey";

-- AddForeignKey
ALTER TABLE "amendment_decision" ADD CONSTRAINT "amendment_decision_signedAmendmentDecisionDocumentId_fkey" FOREIGN KEY ("signedAmendmentDecisionDocumentId") REFERENCES "document"("id") ON DELETE SET NULL ON UPDATE CASCADE;
