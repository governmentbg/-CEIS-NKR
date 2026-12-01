-- CreateIndex
CREATE UNIQUE INDEX "amendment_decision_signedAmendmentDecisionDocumentId_key" ON "amendment_decision"("signedAmendmentDecisionDocumentId");

-- AddForeignKey
ALTER TABLE "amendment_decision" ADD CONSTRAINT "amendment_decision_signedAmendmentDecisionDocumentId_fkey" FOREIGN KEY ("signedAmendmentDecisionDocumentId") REFERENCES "amendment_decision_document"("id") ON DELETE SET NULL ON UPDATE CASCADE;
