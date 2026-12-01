-- AlterEnum
ALTER TYPE "ApplicationLogModuleType" ADD VALUE 'Concedent';
ALTER TYPE "ApplicationLogModuleType" ADD VALUE 'Organization';
ALTER TYPE "ApplicationLogModuleType" ADD VALUE 'Procedure';

-- AlterEnum
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'Register';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'UpdateUserStatus';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'CreateConcedent';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'UpdateConcedent';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'UpdateConcedentAsAdmin';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'UpdateEmployeeRoles';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'UpdateEmployeeStatus';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'CreateOrganizationInvitation';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'CancelOrganizationInvitation';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'AcceptOrganizationInvitation';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'UpdateOrganizationStatus';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'CreateProcedure';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'SubmitProcedureForPublication';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'CreateProcedureAmendment';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'SubmitProcedureAmendmentForPublication';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'DiscardProcedureAmendment';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'CreateProcedureComplaint';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'FinalizeProcedureComplaint';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'DeleteProcedureComplaint';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'SuspendProcedure';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'SignOpeningDecision';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'SignAmendmentDecision';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'CreateTerminationDecision';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'SignTerminationDecision';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'DeleteTerminationDecision';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'CreateSelectionDecision';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'SignSelectionDecision';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'TerminateProcedure';
ALTER TYPE "ApplicationLogOperationType" ADD VALUE 'CompleteProcedure';
