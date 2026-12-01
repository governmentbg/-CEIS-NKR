import "server-only";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import type { Procedure } from "../../../procedure";
import type { ProcedureComplaint } from "../../domain/procedure-complaint";
import { procedureComplaintRepository } from "../../infrastructure/procedure-complaint-repository";
import { ensureNewDocumentsBelongToComplaint } from "../fill-procedure-complaint/fill-procedure-complaint";
import { loadProcedureComplaintForUpdate } from "../load-procedure-complaint-for-update/load-procedure-complaint-for-update";
import type { AddProcedureComplaintDecisionInput } from "./add-procedure-complaint-decision.validation";

// Records a reviewing body's decision or ruling and nothing more: the
// procedure is never suspended, resumed or terminated by it, whatever its
// status. Court cases outlive the procedure, so an ended procedure still takes
// decisions and rulings.
export async function addProcedureComplaintDecisionUseCase(
    procedureComplaint: ProcedureComplaint,
    procedure: Procedure,
    input: AddProcedureComplaintDecisionInput,
): Promise<Result<{ decisionId: string }>> {
    const enrichedResult = procedure.ensureNotAwaitingEnrichment();
    if (!enrichedResult.isSuccess) {
        return enrichedResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType:
            applicationLogOperationType.recordProcedureComplaintDecision,
    });

    return await executeInTransactionForResult(async () => {
        const loadResult = await loadProcedureComplaintForUpdate({
            procedureComplaintId: procedureComplaint.id,
            procedureId: procedure.id,
        });
        if (!loadResult.isSuccess) {
            return loadResult;
        }

        const { procedureComplaint: lockedComplaint } = loadResult.value;

        const addResult = lockedComplaint.addDecision({
            type: input.type,
            reviewBody: input.reviewBody,
            decisionNumber: input.decisionNumber,
            decisionDate: input.decisionDate,
            documentId: input.documentId,
        });
        if (!addResult.isSuccess) {
            return addResult;
        }

        const { decision } = addResult.value;

        const attachResult = await ensureNewDocumentsBelongToComplaint(
            lockedComplaint,
            [decision.documentId],
        );
        if (!attachResult.isSuccess) {
            return attachResult;
        }

        await procedureComplaintRepository.update(lockedComplaint);
        await writeLog({
            procedureId: procedure.id,
            complaintId: lockedComplaint.id,
            decisionId: decision.id,
            type: decision.type,
            reviewBody: decision.reviewBody,
        });

        return success({ decisionId: decision.id });
    });
}
