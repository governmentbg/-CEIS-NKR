import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { isLiveProcedureStatus, type Procedure } from "../../../procedure";
import { ProcedureComplaint } from "../../domain/procedure-complaint";
import { procedureComplaintRepository } from "../../infrastructure/procedure-complaint-repository";

// Registers an empty complaint against a live procedure. The status rule is
// checked here rather than on the entity because it belongs to the procedure.
// A suspended procedure still accepts complaints: several may be live at once.
export async function createProcedureComplaintUseCase(
    procedure: Procedure,
): Promise<Result<{ procedureComplaintId: string }>> {
    const enrichedResult = procedure.ensureNotAwaitingEnrichment();
    if (!enrichedResult.isSuccess) {
        return enrichedResult;
    }

    if (!isLiveProcedureStatus(procedure.status)) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.errors.complaintRequiresOpenProcedure,
        });
    }

    const createResult = ProcedureComplaint.create({
        procedureId: procedure.id,
    });
    if (!createResult.isSuccess) {
        return createResult;
    }

    const { procedureComplaint } = createResult.value;

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.createProcedureComplaint,
    });

    await executeInTransaction(async () => {
        await procedureComplaintRepository.create(procedureComplaint);
        await writeLog({
            procedureId: procedure.id,
            complaintId: procedureComplaint.id,
        });
    });

    return success({ procedureComplaintId: procedureComplaint.id });
}
