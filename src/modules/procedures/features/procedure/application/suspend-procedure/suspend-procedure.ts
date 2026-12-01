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
import type { Procedure } from "../../domain/procedure";
import { procedureRepository } from "../../infrastructure/procedure-repository";

// Suspension is the concedent's own act: it needs no complaint and takes no
// input. The procedure is re-read under its row lock, so a concurrent suspend
// finds it already SUSPENDED and fails.
export async function suspendProcedureUseCase(
    procedure: Procedure,
): Promise<Result> {
    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.suspendProcedure,
    });

    return await executeInTransactionForResult(async () => {
        const lockedProcedure = await procedureRepository.findByIdForUpdate(
            procedure.id,
        );
        if (!lockedProcedure) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
        }

        const suspendResult = lockedProcedure.suspend({
            suspendedAt: new Date(),
        });
        if (!suspendResult.isSuccess) {
            return suspendResult;
        }

        await procedureRepository.update(lockedProcedure);
        await writeLog({ procedureId: lockedProcedure.id });

        return success();
    });
}
