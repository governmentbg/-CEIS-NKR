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
import { type Procedure, ProcedureType } from "../../../procedure";
import { TerminationDecision } from "../../domain/termination-decision";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

// A termination decision is created on demand rather than alongside the
// procedure, so this both gates on the procedure still being terminable and
// keeps the one-decision-per-procedure rule. The `@unique` procedureId is the
// last line of defence: two concurrent creates lose the race as a database
// error rather than as a second decision.
export async function createTerminationDecisionUseCase(
    procedure: Procedure,
): Promise<Result<{ terminationDecisionId: string }>> {
    const terminableResult = procedure.ensureTerminable();
    if (!terminableResult.isSuccess) {
        return terminableResult;
    }

    const existing = await terminationDecisionRepository.findByProcedureId(
        procedure.id,
    );
    if (existing) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.errors.terminationDecisionAlreadyExists,
        });
    }

    const createResult = TerminationDecision.create({
        procedureId: procedure.id,
        isForProcedureAboveEuropeanThreshold:
            procedure.isAboveEuropeanThreshold,
        isForOpenProcedure: procedure.procedureType === ProcedureType.Open,
    });
    if (!createResult.isSuccess) {
        return createResult;
    }

    const { terminationDecision } = createResult.value;

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.createTerminationDecision,
    });

    await executeInTransaction(async () => {
        await terminationDecisionRepository.create(terminationDecision);
        await writeLog({
            procedureId: procedure.id,
            decisionId: terminationDecision.id,
        });
    });

    return success({ terminationDecisionId: terminationDecision.id });
}
