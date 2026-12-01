-- The FinalizeProcedureComplaint application-log operation is renamed to
-- RecordProcedureComplaintDecision. The new value was added by
-- 20260915140645_add_record_procedure_complaint_decision_and_resume_procedure_log_operations,
-- so it is usable here; the data move precedes the enum swap, whose cast would
-- otherwise fail on any entry still carrying the removed value.

-- 1. Move every entry written under the old operation onto the new one.
UPDATE "application_log_entry"
SET "operationType" = 'RecordProcedureComplaintDecision'
WHERE "operationType" = 'FinalizeProcedureComplaint';

DO $$
DECLARE
    "remainingCount" integer;
BEGIN
    SELECT count(*) INTO "remainingCount"
    FROM "application_log_entry"
    WHERE "operationType" = 'FinalizeProcedureComplaint';

    IF "remainingCount" > 0 THEN
        RAISE EXCEPTION
            'Migration aborted: % application log entry(ies) still carry the removed FinalizeProcedureComplaint operation.',
            "remainingCount";
    END IF;
END $$;

-- 2. AlterEnum
BEGIN;
CREATE TYPE "ApplicationLogOperationType_new" AS ENUM ('LogIn', 'LogOut', 'Register', 'UpdateUserStatus', 'CreateConcedent', 'UpdateConcedent', 'UpdateConcedentAsAdmin', 'UpdateEmployeeRoles', 'UpdateEmployeeStatus', 'CreateOrganizationInvitation', 'CancelOrganizationInvitation', 'AcceptOrganizationInvitation', 'UpdateOrganizationStatus', 'CreateProcedure', 'SubmitProcedureForPublication', 'ConfirmProcedureGazettePublication', 'CreateProcedureAmendment', 'SubmitProcedureAmendmentForPublication', 'DiscardProcedureAmendment', 'CreateProcedureComplaint', 'RecordProcedureComplaintDecision', 'DeleteProcedureComplaint', 'PublishProcedureComplaint', 'SuspendProcedure', 'ResumeProcedureFromSuspension', 'GenerateOpeningDecisionDocument', 'SignOpeningDecision', 'GenerateAmendmentDecisionDocument', 'SignAmendmentDecision', 'CreateTerminationDecision', 'GenerateTerminationDecisionDocument', 'SignTerminationDecision', 'DeleteTerminationDecision', 'CreateSelectionDecision', 'GenerateSelectionDecisionDocument', 'SignSelectionDecision', 'TerminateProcedure', 'CompleteProcedure', 'CreateConcession', 'SubmitConcessionForPublication', 'ConfirmConcessionGazettePublication', 'WithdrawConcessionPublication', 'TerminateConcession', 'CreateConcessionAmendment', 'DiscardConcessionAmendment', 'SubmitConcessionAmendmentForPublication', 'ApplyConcessionAmendment', 'CreateConcessionAmendmentNotice', 'DeleteConcessionAmendmentNotice', 'CreateFolder', 'RenameFolder', 'DeleteFolder', 'ChangeFolderVisibility', 'UpdateFolderAccess', 'CreateFileEntry', 'RenameFileEntry', 'DeleteFileEntry', 'ChangeFileVisibility', 'CreatePublicContentItem', 'UpdatePublicContentItem', 'DeletePublicContentItem', 'UpdatePublicContentItemVisibility', 'CreateNewsArticle', 'UpdateNewsArticle', 'DeleteNewsArticle', 'ChangeNewsArticleVisibility', 'UpdateSystemPage');
ALTER TABLE "application_log_entry" ALTER COLUMN "operationType" TYPE "ApplicationLogOperationType_new" USING ("operationType"::text::"ApplicationLogOperationType_new");
ALTER TYPE "ApplicationLogOperationType" RENAME TO "ApplicationLogOperationType_old";
ALTER TYPE "ApplicationLogOperationType_new" RENAME TO "ApplicationLogOperationType";
DROP TYPE "public"."ApplicationLogOperationType_old";
COMMIT;

