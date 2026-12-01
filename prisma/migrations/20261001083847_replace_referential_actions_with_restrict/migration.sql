-- DropForeignKey
ALTER TABLE "account" DROP CONSTRAINT "account_userId_fkey";

-- DropForeignKey
ALTER TABLE "amendment_decision" DROP CONSTRAINT "amendment_decision_signedAmendmentDecisionDocumentId_fkey";

-- DropForeignKey
ALTER TABLE "concedent_contact_details" DROP CONSTRAINT "concedent_contact_details_concedentId_fkey";

-- DropForeignKey
ALTER TABLE "concedent_root_folder_entry" DROP CONSTRAINT "concedent_root_folder_entry_concedentRootFoldersId_fkey";

-- DropForeignKey
ALTER TABLE "concedent_root_folder_entry" DROP CONSTRAINT "concedent_root_folder_entry_folderId_fkey";

-- DropForeignKey
ALTER TABLE "concession" DROP CONSTRAINT "concession_amendmentOfConcessionId_fkey";

-- DropForeignKey
ALTER TABLE "concession_subcontracting_contract_activity" DROP CONSTRAINT "concession_subcontracting_contract_activity_activityId_fkey";

-- DropForeignKey
ALTER TABLE "concession_subcontracting_contract_activity" DROP CONSTRAINT "concession_subcontracting_contract_activity_contractId_fkey";

-- DropForeignKey
ALTER TABLE "concession_subcontracting_contract_share" DROP CONSTRAINT "concession_subcontracting_contract_share_contractId_fkey";

-- DropForeignKey
ALTER TABLE "concession_subcontracting_contract_share" DROP CONSTRAINT "concession_subcontracting_contract_share_shareId_fkey";

-- DropForeignKey
ALTER TABLE "concessionaire_selection_decision_document" DROP CONSTRAINT "concessionaire_selection_decision_document_concessionaireS_fkey";

-- DropForeignKey
ALTER TABLE "employee" DROP CONSTRAINT "employee_organizationId_fkey";

-- DropForeignKey
ALTER TABLE "employee" DROP CONSTRAINT "employee_userId_fkey";

-- DropForeignKey
ALTER TABLE "file" DROP CONSTRAINT "file_parentFolderId_fkey";

-- DropForeignKey
ALTER TABLE "folder" DROP CONSTRAINT "folder_parentFolderId_fkey";

-- DropForeignKey
ALTER TABLE "folder_access" DROP CONSTRAINT "folder_access_folderId_fkey";

-- DropForeignKey
ALTER TABLE "invitation" DROP CONSTRAINT "invitation_inviterId_fkey";

-- DropForeignKey
ALTER TABLE "invitation" DROP CONSTRAINT "invitation_organizationId_fkey";

-- DropForeignKey
ALTER TABLE "news_article" DROP CONSTRAINT "news_article_thumbnailImageId_fkey";

-- DropForeignKey
ALTER TABLE "procedure" DROP CONSTRAINT "procedure_amendmentOfProcedureId_fkey";

-- DropForeignKey
ALTER TABLE "procedure_complaint" DROP CONSTRAINT "procedure_complaint_complaintDocumentId_fkey";

-- DropForeignKey
ALTER TABLE "procedure_complaint" DROP CONSTRAINT "procedure_complaint_decisionDocumentId_fkey";

-- DropForeignKey
ALTER TABLE "procedure_complaint_additional_document" DROP CONSTRAINT "procedure_complaint_additional_document_documentId_fkey";

-- DropForeignKey
ALTER TABLE "procedure_complaint_additional_document" DROP CONSTRAINT "procedure_complaint_additional_document_procedureComplaint_fkey";

-- DropForeignKey
ALTER TABLE "session" DROP CONSTRAINT "session_userId_fkey";

-- DropForeignKey
ALTER TABLE "subscription_filter" DROP CONSTRAINT "subscription_filter_emailSubscriptionId_fkey";

-- DropForeignKey
ALTER TABLE "termination_decision_document" DROP CONSTRAINT "termination_decision_document_terminationDecisionId_fkey";

-- DropForeignKey
ALTER TABLE "user" DROP CONSTRAINT "user_imageDocumentId_fkey";

-- AddForeignKey
ALTER TABLE "user" ADD CONSTRAINT "user_imageDocumentId_fkey" FOREIGN KEY ("imageDocumentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concedent_contact_details" ADD CONSTRAINT "concedent_contact_details_concedentId_fkey" FOREIGN KEY ("concedentId") REFERENCES "concedent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_subcontracting_contract_activity" ADD CONSTRAINT "concession_subcontracting_contract_activity_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "concession_subcontracting_contract"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_subcontracting_contract_activity" ADD CONSTRAINT "concession_subcontracting_contract_activity_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "concession_subcontracting_activity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_subcontracting_contract_share" ADD CONSTRAINT "concession_subcontracting_contract_share_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "concession_subcontracting_contract"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession_subcontracting_contract_share" ADD CONSTRAINT "concession_subcontracting_contract_share_shareId_fkey" FOREIGN KEY ("shareId") REFERENCES "concession_subcontracting_share"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concession" ADD CONSTRAINT "concession_amendmentOfConcessionId_fkey" FOREIGN KEY ("amendmentOfConcessionId") REFERENCES "concession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folder" ADD CONSTRAINT "folder_parentFolderId_fkey" FOREIGN KEY ("parentFolderId") REFERENCES "folder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "file" ADD CONSTRAINT "file_parentFolderId_fkey" FOREIGN KEY ("parentFolderId") REFERENCES "folder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concedent_root_folder_entry" ADD CONSTRAINT "concedent_root_folder_entry_concedentRootFoldersId_fkey" FOREIGN KEY ("concedentRootFoldersId") REFERENCES "concedent_root_folders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concedent_root_folder_entry" ADD CONSTRAINT "concedent_root_folder_entry_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "folder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "folder_access" ADD CONSTRAINT "folder_access_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "folder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "news_article" ADD CONSTRAINT "news_article_thumbnailImageId_fkey" FOREIGN KEY ("thumbnailImageId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee" ADD CONSTRAINT "employee_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee" ADD CONSTRAINT "employee_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_inviterId_fkey" FOREIGN KEY ("inviterId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amendment_decision" ADD CONSTRAINT "amendment_decision_signedAmendmentDecisionDocumentId_fkey" FOREIGN KEY ("signedAmendmentDecisionDocumentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concessionaire_selection_decision_document" ADD CONSTRAINT "concessionaire_selection_decision_document_concessionaireS_fkey" FOREIGN KEY ("concessionaireSelectionDecisionId") REFERENCES "concessionaire_selection_decision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_complaint" ADD CONSTRAINT "procedure_complaint_complaintDocumentId_fkey" FOREIGN KEY ("complaintDocumentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_complaint" ADD CONSTRAINT "procedure_complaint_decisionDocumentId_fkey" FOREIGN KEY ("decisionDocumentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_complaint_additional_document" ADD CONSTRAINT "procedure_complaint_additional_document_procedureComplaint_fkey" FOREIGN KEY ("procedureComplaintId") REFERENCES "procedure_complaint"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure_complaint_additional_document" ADD CONSTRAINT "procedure_complaint_additional_document_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "procedure" ADD CONSTRAINT "procedure_amendmentOfProcedureId_fkey" FOREIGN KEY ("amendmentOfProcedureId") REFERENCES "procedure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "termination_decision_document" ADD CONSTRAINT "termination_decision_document_terminationDecisionId_fkey" FOREIGN KEY ("terminationDecisionId") REFERENCES "termination_decision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_filter" ADD CONSTRAINT "subscription_filter_emailSubscriptionId_fkey" FOREIGN KEY ("emailSubscriptionId") REFERENCES "email_subscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
