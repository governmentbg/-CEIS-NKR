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
// Imported by file path rather than the termination-decision barrel: that
// feature already depends on the procedure feature, so routing this back-edge
// through its index would make the feature dependency graph cyclic.
import { getTerminationDecisionByProcedureId } from "../../../termination-decision/application/get-termination-decision-by-procedure-id/get-termination-decision-by-procedure-id";
import type { Procedure } from "../../domain/procedure";
import { procedureRepository } from "../../infrastructure/procedure-repository";

export type TerminateProcedureResult = {
    readonly procedureId: string;
    // The repeat procedure a "terminate and repeat" decision opens, so the
    // caller can send the concedent straight to it. Null for every other
    // termination type.
    readonly repeatProcedureId: string | null;
};

// Terminates a procedure on the strength of its signed termination decision. A
// "terminate and repeat" decision additionally opens the repeat procedure, which
// restarts the same concession under the terminated procedure's registry file
// number; both writes land in one transaction so a procedure is never left
// terminated without the repeat it promised.
export async function terminateProcedureUseCase(
    procedure: Procedure,
): Promise<Result<TerminateProcedureResult>> {
    const statusBeforeTermination = procedure.status;

    const terminationDecision = await getTerminationDecisionByProcedureId(
        procedure.id,
    );
    if (!terminationDecision) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.terminationDecisionNotFound,
        });
    }

    const signedResult = terminationDecision.ensureSigned();
    if (!signedResult.isSuccess) {
        return signedResult;
    }

    const logTermination = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.terminateProcedure,
    });

    // The signed decision dates the termination. Its date is nullable on the
    // entity — only the sign action's schema requires one — so a decision signed
    // by any other path falls back to the moment the registry terminated.
    const finishedAt = terminationDecision.decisionDate ?? new Date();

    if (!terminationDecision.createsRepeatProcedure) {
        const terminateResult = procedure.terminate({ finishedAt });
        if (!terminateResult.isSuccess) {
            return terminateResult;
        }

        const updated = await executeInTransaction(async () => {
            const procedureUpdated =
                await procedureRepository.updateIfUnchanged(procedure, {
                    status: statusBeforeTermination,
                });
            if (!procedureUpdated) {
                return false;
            }

            await logTermination({ procedureId: procedure.id });

            return true;
        });
        if (!updated) {
            return failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.procedureNotTerminable,
            });
        }

        return success({ procedureId: procedure.id, repeatProcedureId: null });
    }

    // The repeat is branched off before the transition, while the procedure is
    // still terminable: `createRepeat` copies the basic data from a live
    // procedure and rejects one that has already moved on.
    const repeatResult = procedure.createRepeat();
    if (!repeatResult.isSuccess) {
        return repeatResult;
    }

    const { repeatProcedure } = repeatResult.value;

    const terminateResult = procedure.terminate({ finishedAt });
    if (!terminateResult.isSuccess) {
        return terminateResult;
    }

    const updated = await executeInTransaction(async () => {
        const procedureUpdated = await procedureRepository.updateIfUnchanged(
            procedure,
            { status: statusBeforeTermination },
        );
        if (!procedureUpdated) {
            return false;
        }

        await procedureRepository.create(repeatProcedure);
        await logTermination({ procedureId: procedure.id });

        return true;
    });
    if (!updated) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.procedureNotTerminable,
        });
    }

    return success({
        procedureId: procedure.id,
        repeatProcedureId: repeatProcedure.id,
    });
}
