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
import {
    ensureNewDocumentsBelongToComplaint,
    fillProcedureComplaint,
} from "../fill-procedure-complaint/fill-procedure-complaint";
import { loadProcedureComplaintForUpdate } from "../load-procedure-complaint-for-update/load-procedure-complaint-for-update";
import type { PublishProcedureComplaintInput } from "./publish-procedure-complaint.validation";

// Saves and publishes in one act: the form is filled exactly as a save would
// fill it and the complaint moves to PUBLISHED, which makes its PDF public. The
// procedure is never read for a decision and never written. The aggregates are
// re-read under the procedure's complaint-row lock, so a second request for the
// same publication finds the complaint already PUBLISHED and fails.
export async function publishProcedureComplaintUseCase(
    procedureComplaint: ProcedureComplaint,
    procedure: Procedure,
    input: PublishProcedureComplaintInput,
): Promise<Result> {
    const enrichedResult = procedure.ensureNotAwaitingEnrichment();
    if (!enrichedResult.isSuccess) {
        return enrichedResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.publishProcedureComplaint,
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

        const fillResult = fillProcedureComplaint(lockedComplaint, input);
        if (!fillResult.isSuccess) {
            return fillResult;
        }

        const publishResult = lockedComplaint.publish();
        if (!publishResult.isSuccess) {
            return publishResult;
        }

        const attachResult = await ensureNewDocumentsBelongToComplaint(
            lockedComplaint,
            fillResult.value.newAdditionalDocumentIds,
        );
        if (!attachResult.isSuccess) {
            return attachResult;
        }

        await procedureComplaintRepository.update(lockedComplaint);
        await writeLog({
            procedureId: procedure.id,
            complaintId: lockedComplaint.id,
        });

        return success();
    });
}
