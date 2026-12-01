import "server-only";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { ProcedureComplaint } from "../../domain/procedure-complaint";
import { procedureComplaintRepository } from "../../infrastructure/procedure-complaint-repository";

// A hard delete, safe only for a DRAFT complaint: it holds no fields and no
// document references, and the audit extension still records the removal with
// its actor.
export async function deleteProcedureComplaintUseCase(
    procedureComplaint: ProcedureComplaint,
): Promise<Result> {
    const deletableResult = procedureComplaint.ensureDeletable();
    if (!deletableResult.isSuccess) {
        return deletableResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.deleteProcedureComplaint,
    });

    await executeInTransaction(async () => {
        await procedureComplaintRepository.deleteById(procedureComplaint.id);
        await writeLog({
            procedureId: procedureComplaint.procedureId,
            complaintId: procedureComplaint.id,
        });
    });

    return success();
}
