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
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import { canDeletePreliminaryControl } from "../../domain/can-delete-preliminary-control";
import { procedureBatchPreliminaryControlDocumentRepository } from "../../infrastructure/procedure-batch-preliminary-control-document-repository";
import { procedureBatchPreliminaryControlRepository } from "../../infrastructure/procedure-batch-preliminary-control-repository";
import type { DeletePreliminaryControlInput } from "./delete-preliminary-control.validation";

export async function deletePreliminaryControlUseCase(
    input: DeletePreliminaryControlInput,
): Promise<Result> {
    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedureBatchPreliminaryControl,
        operationType:
            applicationLogOperationType.deleteProcedureBatchPreliminaryControl,
    });

    return executeInTransactionForResult(async (): Promise<Result> => {
        const control =
            await procedureBatchPreliminaryControlRepository.findByIdForUpdate(
                input.controlId,
            );
        if (!control) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.preliminaryControl.errors.notFound,
            });
        }

        const documents =
            await procedureBatchPreliminaryControlDocumentRepository.findAllByControlId(
                control.id,
            );
        if (!canDeletePreliminaryControl(documents)) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    str.preliminaryControl.errors.cannotDeleteGenerated,
            });
        }

        await procedureBatchPreliminaryControlDocumentRepository.deleteByControlId(
            control.id,
        );
        await procedureBatchPreliminaryControlRepository.delete(control.id);
        await writeLog({
            preliminaryControlId: control.id,
            name: control.name,
        });

        return success();
    });
}
