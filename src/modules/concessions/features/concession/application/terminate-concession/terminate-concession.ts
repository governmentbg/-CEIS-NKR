import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { toCalendarDate } from "@/building-blocks/domain/calendar-date";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
// Imported by file path rather than the concession-documents barrel: that
// feature depends on this one, so the gate read is a back-edge whatever imports
// it, and routing it through the index would make the feature dependency graph
// cyclic.
import { validateConcessionTerminationDocuments } from "../../../concession-documents/application/validate-concession-termination-documents/validate-concession-termination-documents";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

export async function terminateConcession(
    concessionId: string,
    terminatedOn: Date = new Date(),
): Promise<Result> {
    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType: applicationLogOperationType.terminateConcession,
    });

    return executeInTransactionForResult(async () => {
        const concession =
            await concessionRepository.findByIdForUpdate(concessionId);

        if (!concession) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.concessions.errors.notFound,
            });
        }

        if (concession.status !== ConcessionStatus.Open) {
            return failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.concessionNotTerminable,
            });
        }

        // A published amendment notice applies back onto the concession it
        // amends, so terminating while one is in flight would merge a change set
        // into a dead register entry. The check needs a repository query, so it
        // lives here rather than on the entity.
        const amendment =
            await concessionRepository.findAmendmentByOriginalId(concessionId);
        if (amendment) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    str.concessions.errors.concessionNotTerminableWithAmendment,
            });
        }

        const documentsResult =
            await validateConcessionTerminationDocuments(concessionId);
        if (!documentsResult.isSuccess) {
            return documentsResult;
        }

        const terminateResult = concession.terminate({
            terminatedOn: toCalendarDate(terminatedOn),
        });
        if (!terminateResult.isSuccess) {
            return terminateResult;
        }

        await concessionRepository.update(concession);

        await writeLog({ concessionId });

        return success();
    });
}
