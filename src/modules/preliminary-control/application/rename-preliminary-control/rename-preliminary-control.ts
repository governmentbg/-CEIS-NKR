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
import { procedureBatchPreliminaryControlRepository } from "../../infrastructure/procedure-batch-preliminary-control-repository";
import type { RenamePreliminaryControlInput } from "./rename-preliminary-control.validation";

export async function renamePreliminaryControlUseCase(
    input: RenamePreliminaryControlInput,
): Promise<Result> {
    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedureBatchPreliminaryControl,
        operationType:
            applicationLogOperationType.renameProcedureBatchPreliminaryControl,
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

        const previousName = control.name;
        const renameResult = control.rename(input.name);
        if (!renameResult.isSuccess) {
            return renameResult;
        }

        await procedureBatchPreliminaryControlRepository.update(control);
        await writeLog({
            preliminaryControlId: control.id,
            previousName,
            name: control.name,
        });

        return success();
    });
}
