import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    type ApplicationLogOperationType,
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import {
    type FailureResult,
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    executeInTransaction,
    isUniqueConstraintViolation,
} from "@/building-blocks/infrastructure/database";
import type { Procedure } from "../../../procedure";
import { ConcessionaireSelectionDecision } from "../../domain/concessionaire-selection-decision";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";
import { concessionaireSelectionDecisionRepository } from "../../infrastructure/concessionaire-selection-decision-repository";

const operationTypeByKind: Record<
    ConcessionaireSelectionDecisionKind,
    ApplicationLogOperationType
> = {
    [ConcessionaireSelectionDecisionKind.FirstRanked]:
        applicationLogOperationType.createSelectionDecision,
    [ConcessionaireSelectionDecisionKind.SecondRanked]:
        applicationLogOperationType.createSecondRankSelectionDecision,
};

// The decision is created on demand once the procedure reaches evaluation. The
// `@@unique([procedureId, kind])` index is the last line of defence: the
// existence check is not atomic, so two concurrent creates of the same kind are
// separated by the constraint and the loser is reported as an existing decision
// rather than as a server error. The second-place decision additionally
// requires the first one to be signed — чл. 121, ал. 2 ЗК presupposes an award
// that the determined concessionaire then failed to honour.
export async function createConcessionaireSelectionDecisionUseCase(
    procedure: Procedure,
    kind: ConcessionaireSelectionDecisionKind,
): Promise<Result<{ concessionaireSelectionDecisionId: string }>> {
    const openResult = procedure.ensureOpen();
    if (!openResult.isSuccess) {
        return openResult;
    }

    const gateResult = await ensureKindCanBeCreated(procedure.id, kind);
    if (!gateResult.isSuccess) {
        return gateResult;
    }

    const createResult = ConcessionaireSelectionDecision.create({
        procedureId: procedure.id,
        kind,
    });
    if (!createResult.isSuccess) {
        return createResult;
    }

    const { concessionaireSelectionDecision } = createResult.value;

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: operationTypeByKind[kind],
    });

    try {
        await executeInTransaction(async () => {
            await concessionaireSelectionDecisionRepository.create(
                concessionaireSelectionDecision,
            );
            await writeLog({
                procedureId: procedure.id,
                decisionId: concessionaireSelectionDecision.id,
            });
        });
    } catch (error) {
        if (isUniqueConstraintViolation(error)) {
            return alreadyExistsFailure(kind);
        }

        throw error;
    }

    return success({
        concessionaireSelectionDecisionId: concessionaireSelectionDecision.id,
    });
}

function alreadyExistsFailure(
    kind: ConcessionaireSelectionDecisionKind,
): FailureResult {
    return failure({
        kind: failureKind.state,
        messageKeyword:
            kind === ConcessionaireSelectionDecisionKind.FirstRanked
                ? str.procedures.errors
                      .concessionaireSelectionDecisionAlreadyExists
                : str.procedures.errors
                      .secondRankConcessionaireSelectionDecisionAlreadyExists,
    });
}

async function ensureKindCanBeCreated(
    procedureId: string,
    kind: ConcessionaireSelectionDecisionKind,
): Promise<Result> {
    const existing =
        await concessionaireSelectionDecisionRepository.findByProcedureIdAndKind(
            procedureId,
            kind,
        );
    if (existing) {
        return alreadyExistsFailure(kind);
    }

    if (kind === ConcessionaireSelectionDecisionKind.FirstRanked) {
        return success();
    }

    const firstRanked =
        await concessionaireSelectionDecisionRepository.findByProcedureIdAndKind(
            procedureId,
            ConcessionaireSelectionDecisionKind.FirstRanked,
        );
    if (!firstRanked) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.errors
                    .concessionaireSelectionDecisionNotSignedYet,
        });
    }

    const signedResult = firstRanked.ensureSigned();
    if (!signedResult.isSuccess) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.errors
                    .concessionaireSelectionDecisionNotSignedYet,
        });
    }

    return success();
}
