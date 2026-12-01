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
import { queuedDomainEventDispatcher } from "@/building-blocks/infrastructure/domain-events";
// Imported by file path rather than the concessionaire-selection-decision
// barrel: that feature already depends on the procedure feature, so routing this
// back-edge through its index would make the feature dependency graph cyclic.
import { getEffectiveConcessionaireSelectionDecision } from "../../../concessionaire-selection-decision/application/get-effective-concessionaire-selection-decision/get-effective-concessionaire-selection-decision";
import type { Procedure } from "../../domain/procedure";
import { procedureRepository } from "../../infrastructure/procedure-repository";

// Completes a procedure on the strength of its signed concessionaire-selection
// decision: the concessionaire is determined, so the procedure has nothing left
// to do.
export async function completeProcedureUseCase(
    procedure: Procedure,
): Promise<Result<{ procedureId: string }>> {
    const statusBeforeCompletion = procedure.status;

    const decision = await getEffectiveConcessionaireSelectionDecision(
        procedure.id,
    );
    if (!decision) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.errors.concessionaireSelectionDecisionNotSigned,
        });
    }

    const signedResult = decision.ensureSigned();
    if (!signedResult.isSuccess) {
        return signedResult;
    }

    // The signed decision dates the completion. Its date is nullable on the
    // entity — only the sign action's schema requires one — so a decision signed
    // by any other path falls back to the moment the registry completed it.
    const completeResult = procedure.markCompleted({
        finishedAt: decision.decisionDate ?? new Date(),
    });
    if (!completeResult.isSuccess) {
        return completeResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.completeProcedure,
    });

    // The concession the completion produces is created asynchronously by a
    // subscriber in the concessions module, so the events are queued in the same
    // transaction as the transition and only when that transition actually won.
    const { domainEvents } = completeResult.value;
    const updated = await executeInTransaction(async () => {
        const transitioned = await procedureRepository.updateIfUnchanged(
            procedure,
            { status: statusBeforeCompletion },
        );

        if (transitioned) {
            await queuedDomainEventDispatcher.dispatchMany(domainEvents);
            await writeLog({
                procedureId: procedure.id,
                concessionaireSelectionDecisionId: decision.id,
            });
        }

        return transitioned;
    });
    if (!updated) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.invalidStatusTransition,
        });
    }

    return success({ procedureId: procedure.id });
}
