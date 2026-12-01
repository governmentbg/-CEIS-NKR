import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { procedureRepository } from "../../infrastructure/procedure-repository";

export async function returnProcedureToDraft(
    procedureId: string,
): Promise<Result> {
    const procedure = await procedureRepository.findById(procedureId);

    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const statusBeforeReturn = procedure.status;

    const returnResult = procedure.returnToDraft();

    if (!returnResult.isSuccess) {
        return returnResult;
    }

    const updated = await executeInTransaction(async () => {
        return procedureRepository.updateIfUnchanged(procedure, {
            status: statusBeforeReturn,
        });
    });

    if (!updated) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.invalidStatusTransition,
        });
    }

    return success();
}
