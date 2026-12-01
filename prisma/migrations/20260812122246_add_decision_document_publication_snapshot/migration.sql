-- AlterTable
ALTER TABLE "amendment_decision" ADD COLUMN     "signedFromDocumentId" UUID;

-- AlterTable
ALTER TABLE "amendment_decision_document" ADD COLUMN     "publicationDocumentId" UUID;

-- AlterTable
ALTER TABLE "opening_decision" ADD COLUMN     "signedFromDocumentId" UUID;

-- AlterTable
ALTER TABLE "opening_decision_document" ADD COLUMN     "publicationDocumentId" UUID;

-- AddForeignKey
ALTER TABLE "amendment_decision" ADD CONSTRAINT "amendment_decision_signedFromDocumentId_fkey" FOREIGN KEY ("signedFromDocumentId") REFERENCES "amendment_decision_document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amendment_decision_document" ADD CONSTRAINT "amendment_decision_document_publicationDocumentId_fkey" FOREIGN KEY ("publicationDocumentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opening_decision" ADD CONSTRAINT "opening_decision_signedFromDocumentId_fkey" FOREIGN KEY ("signedFromDocumentId") REFERENCES "opening_decision_document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opening_decision_document" ADD CONSTRAINT "opening_decision_document_publicationDocumentId_fkey" FOREIGN KEY ("publicationDocumentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
